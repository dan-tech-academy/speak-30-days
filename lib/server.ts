import { env } from "cloudflare:workers";
import { cookies } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import { dateInTimezone, getDayAvailability } from "./progress";
import { isPro } from "./entitlements";
import { FREE_AI_RECORDINGS, FREE_QUOTA_BYTES, PRO_QUOTA_BYTES } from "./billing/plans";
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
  | { allowed: true; usageId: number | null; fresh: boolean }
  | { allowed: false; usageId: null; fresh: false };

/**
 * AI analyses the account has used on recordings other than `recordingId` (all of them when omitted).
 * Rows from before analyses were bound to recordings have no recording and always count.
 */
export async function freeAiUsage(userId: string, recordingId: string | null = null): Promise<number> {
  const row = await appEnv().DB.prepare(
    `SELECT COUNT(*) AS used FROM coaching_usage
     WHERE user_id = ? AND (? IS NULL OR recording_id IS NULL OR recording_id <> ?)`,
  ).bind(userId, recordingId, recordingId).first<{ used: number }>();
  return row?.used ?? 0;
}

/**
 * Binds an AI analysis to a recording before any AI work starts. A free account may hold one binding for
 * life; asking again for the same recording reuses it, so an interrupted analysis can be retried. Pro
 * analyses are recorded too, so an account whose Pro lapses has already used its free analysis.
 */
export async function reserveCoaching(user: AppUser, recordingId: string, now = Date.now()): Promise<CoachingReservation> {
  const db = appEnv().DB;
  const existing = () => db.prepare("SELECT id FROM coaching_usage WHERE user_id = ? AND recording_id = ? LIMIT 1")
    .bind(user.id, recordingId).first<{ id: number }>();
  const held = await existing();
  if (held) return { allowed: true, usageId: held.id, fresh: false };
  const limit = isPro(user, now) ? Number.MAX_SAFE_INTEGER : FREE_AI_RECORDINGS;
  const reserved = await db.prepare(
    `INSERT INTO coaching_usage(user_id, created_at, recording_id)
     SELECT ?, ?, ?
     WHERE NOT EXISTS (SELECT 1 FROM coaching_usage WHERE user_id = ? AND recording_id = ?)
       AND (SELECT COUNT(*) FROM coaching_usage WHERE user_id = ?) < ?
     RETURNING id`,
  ).bind(user.id, now, recordingId, user.id, recordingId, user.id, limit).first<{ id: number }>();
  if (reserved) return { allowed: true, usageId: reserved.id, fresh: true };
  const raced = await existing();
  return raced ? { allowed: true, usageId: raced.id, fresh: false } : { allowed: false, usageId: null, fresh: false };
}

/** Gives back an analysis that produced nothing (no audio, no speech) so another recording can use it. */
export async function releaseCoaching(user: AppUser, usageId: number): Promise<void> {
  await appEnv().DB.prepare("DELETE FROM coaching_usage WHERE id = ? AND user_id = ?").bind(usageId, user.id).run();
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

/** The signed-in user for the current page render; memoized so layout and page share one D1 lookup. */
export const getCurrentUser = cache(async (): Promise<AppUser | null> => {
  const jar = await cookies();
  return userFromToken(jar.get("s30_session")?.value);
});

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
