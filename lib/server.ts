import { env } from "cloudflare:workers";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { dateInTimezone, getDayAvailability } from "./progress";
import { isPro } from "./entitlements";
import { FREE_COACHING_PER_WEEK, FREE_QUOTA_BYTES, PRO_QUOTA_BYTES } from "./billing/plans";
import type { BillingEnvironment } from "./billing/config";

type MediaWorkflowBinding = {
  create(options: { id: string; params: { versionId: string } }): Promise<unknown>;
  get(id: string): Promise<{ status(): Promise<{ status: string }> }>;
};
type AiBinding = {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
};
type AppEnvironment = Omit<typeof env, "MEDIA_WORKFLOW" | "AI"> & {
  MEDIA_WORKFLOW?: MediaWorkflowBinding;
  AI?: AiBinding;
} & BillingEnvironment;

export type AppUser = {
  id: string;
  email: string;
  ui_locale: "vi" | "en";
  timezone: string;
  tier: string;
  storage_quota_bytes: number;
  storage_used_bytes: number;
  reminder_enabled: number;
  reminder_hour: number;
  polar_pro_until: number | null;
  sepay_pro_until: number | null;
  polar_customer_id: string | null;
  polar_subscription_id: string | null;
};

export function appEnv() {
  return env as unknown as AppEnvironment;
}

export function anthropicKey(): string | null {
  const key = env.ANTHROPIC_API_KEY?.trim();
  return key && key.startsWith("sk-ant-") ? key : null;
}

export async function reserveAiCall(user: AppUser): Promise<boolean> {
  const row = await appEnv().DB.prepare(
    `INSERT INTO ai_usage(user_id, day, calls) VALUES(?, ?, 1)
     ON CONFLICT(user_id, day) DO UPDATE SET calls = calls + 1
     WHERE calls < ?
     RETURNING calls`,
  ).bind(user.id, todayForUser(user), 40).first<{ calls: number }>();
  return row !== null;
}

export type CoachingReservation =
  | { allowed: true; usageId: number | null; nextSlotAt: null }
  | { allowed: false; usageId: null; nextSlotAt: number };

const COACHING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export async function reserveCoaching(user: AppUser, now = Date.now()): Promise<CoachingReservation> {
  if (isPro(user, now)) return { allowed: true, usageId: null, nextSlotAt: null };

  const reserved = await appEnv().DB.prepare(
    `INSERT INTO coaching_usage(user_id, created_at)
     SELECT ?, ?
     WHERE (SELECT COUNT(*) FROM coaching_usage WHERE user_id = ? AND created_at > ?) < ?
     RETURNING id`,
  ).bind(user.id, now, user.id, now - COACHING_WINDOW_MS, FREE_COACHING_PER_WEEK).first<{ id: number }>();
  if (reserved) return { allowed: true, usageId: reserved.id, nextSlotAt: null };

  const oldest = await appEnv().DB.prepare(
    `SELECT created_at FROM coaching_usage
     WHERE user_id = ? AND created_at > ? ORDER BY created_at ASC LIMIT 1`,
  ).bind(user.id, now - COACHING_WINDOW_MS).first<{ created_at: number }>();
  return { allowed: false, usageId: null, nextSlotAt: (oldest?.created_at ?? now) + COACHING_WINDOW_MS };
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function userFromToken(token: string | undefined): Promise<AppUser | null> {
  if (!token) return null;
  const bindings = appEnv();
  const tokenHash = await sha256(token);
  let row = await bindings.DB.prepare(
    `SELECT u.id, u.email, u.ui_locale, u.timezone, u.tier,
      u.storage_quota_bytes, u.storage_used_bytes, u.reminder_enabled, u.reminder_hour,
      u.polar_pro_until, u.sepay_pro_until, u.polar_customer_id, u.polar_subscription_id
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
  ).bind(tokenHash, Date.now()).first<AppUser>();
  if (!row) return null;

  const now = Date.now();
  const pro = isPro(row, now);
  if ((pro && row.storage_quota_bytes < PRO_QUOTA_BYTES) || (!pro && row.storage_quota_bytes > FREE_QUOTA_BYTES)) {
    const updated = await bindings.DB.prepare(
      `UPDATE users SET storage_quota_bytes = CASE
         WHEN MAX(COALESCE(polar_pro_until, 0), COALESCE(sepay_pro_until, 0)) > ? THEN ?
         ELSE ? END
       WHERE id = ? AND (
         (MAX(COALESCE(polar_pro_until, 0), COALESCE(sepay_pro_until, 0)) > ? AND storage_quota_bytes < ?)
         OR (MAX(COALESCE(polar_pro_until, 0), COALESCE(sepay_pro_until, 0)) <= ? AND storage_quota_bytes > ?)
       )
       RETURNING storage_quota_bytes`,
    ).bind(now, PRO_QUOTA_BYTES, FREE_QUOTA_BYTES, row.id, now, PRO_QUOTA_BYTES, now, FREE_QUOTA_BYTES)
      .first<{ storage_quota_bytes: number }>();
    if (updated) row = { ...row, storage_quota_bytes: updated.storage_quota_bytes };
  }
  return row;
}

export async function getUserFromRequest(request: Request): Promise<AppUser | null> {
  const token = request.headers.get("cookie")?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("s30_session="))
    ?.slice("s30_session=".length);
  return userFromToken(token ? decodeURIComponent(token) : undefined);
}

export async function getCurrentUser(): Promise<AppUser | null> {
  const jar = await cookies();
  return userFromToken(jar.get("s30_session")?.value);
}

export async function requireCurrentUser(nextPath?: string): Promise<AppUser> {
  const user = await getCurrentUser();
  if (!user) redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  return user;
}

export function todayForUser(user: AppUser): string {
  return dateInTimezone(new Date(), user.timezone);
}

export async function activePlan(userId: string) {
  return appEnv().DB.prepare("SELECT * FROM plans WHERE user_id = ? AND status = 'active'")
    .bind(userId).first<{ id: string; language: string; start_date: string; status: string }>();
}

export async function dayIsAvailable(user: AppUser, planId: string, dayNumber: number): Promise<boolean> {
  const plan = await appEnv().DB.prepare("SELECT start_date FROM plans WHERE id = ? AND user_id = ?")
    .bind(planId, user.id).first<{ start_date: string }>();
  if (!plan) return false;
  const days = await appEnv().DB.prepare(
    "SELECT day_number, completed_local_date FROM plan_days WHERE plan_id = ?",
  ).bind(planId).all<{ day_number: number; completed_local_date: string | null }>();
  return getDayAvailability(dayNumber, plan.start_date, days.results, todayForUser(user)) !== "locked";
}

export function extensionForMime(mime: string): string {
  if (mime.includes("mp4")) return "mp4";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("webm")) return "webm";
  return "bin";
}
