import { env } from "cloudflare:workers";
import { cookies } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import { canRecordDay, dateInTimezone, getDayAvailability } from "./progress";
import { isPro } from "./entitlements";
import { now } from "./clock";
import { FREE_QUOTA_BYTES, PRO_QUOTA_BYTES } from "./billing/plans";
import * as coachingUsage from "./coaching-usage";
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
  /** Development only: an ISO time that fixes the clock (lib/clock.ts). */
  DEV_NOW?: string;
  /** Development only: the visitor's country, standing in for the cf-ipcountry header (lib/country.ts). */
  DEV_COUNTRY?: string;
} & BillingEnvironment;

export type AppUser = {
  id: string;
  email: string;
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

export type { CoachingReservation } from "./coaching-usage";

// The free AI analysis rules live in lib/coaching-usage.ts; these bind them to the app's database and to
// the server clock, which development can fix with DEV_NOW.

export function freeAiUsage(userId: string, recordingId: string | null = null): Promise<number> {
  return coachingUsage.freeAiUsage(appEnv().DB, userId, recordingId);
}

export function reserveCoaching(user: AppUser, recordingId: string, at = now().getTime()): Promise<coachingUsage.CoachingReservation> {
  return coachingUsage.reserveCoaching(appEnv().DB, user, recordingId, at);
}

export function releaseUnusedCoaching(user: AppUser, recordingId: string, attemptStartedAt: number): Promise<void> {
  return coachingUsage.releaseUnusedCoaching(appEnv().DB, user.id, recordingId, attemptStartedAt);
}

export function keepCoachingBound(user: AppUser, recordingId: string): Promise<void> {
  return coachingUsage.keepCoachingBound(appEnv().DB, user.id, recordingId, now().getTime());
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
    `SELECT u.id, u.email, u.timezone, u.tier,
      u.storage_quota_bytes, u.storage_used_bytes, u.reminder_enabled, u.reminder_hour,
      u.polar_pro_until, u.sepay_pro_until, u.polar_customer_id, u.polar_subscription_id
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
  ).bind(tokenHash, Date.now()).first<AppUser>();
  if (!row) return null;

  // Membership follows the server clock, which development can fix with DEV_NOW.
  const at = now().getTime();
  const pro = isPro(row, at);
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
    ).bind(at, PRO_QUOTA_BYTES, FREE_QUOTA_BYTES, row.id, at, PRO_QUOTA_BYTES, at, FREE_QUOTA_BYTES)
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

/** The user's local date on the server clock. */
export function todayForUser(user: AppUser): string {
  return dateInTimezone(now(), user.timezone);
}

/** A journey row (`plans`) with its options. */
export type JourneyRecord = {
  id: string;
  user_id: string;
  name: string;
  goals: string;
  days: number;
  take_seconds: number;
  language: string;
  focus: string;
  /** The speaking styles picked at setup, a JSON list of keys in the order shown (`storedSpeakingStyle`); '[]' for none. */
  speaking_style: string;
  /** The speaking style in the person's own words (Other), on one line; '' for none. */
  speaking_style_other: string;
  start_date: string;
  status: "active" | "finished";
  created_at: number;
  finished_at: number | null;
};

/**
 * Every column of `JourneyRecord`. The queries below cast their row to it unchecked, so a field the type gains
 * must be listed here too, or it arrives as undefined.
 */
const JOURNEY_COLUMNS = `id, user_id, name, goals, days, take_seconds, language, focus, speaking_style, speaking_style_other,
  start_date, status, created_at, finished_at`;

/** The journey with this id when it belongs to the user, else null. */
export async function findJourney(userId: string, planId: string): Promise<JourneyRecord | null> {
  return appEnv().DB.prepare(`SELECT ${JOURNEY_COLUMNS} FROM plans WHERE id = ? AND user_id = ?`)
    .bind(planId, userId).first<JourneyRecord>();
}

/** The user's most recently started running journey: the one the one-journey screens and routes act on. */
export async function currentJourney(userId: string): Promise<JourneyRecord | null> {
  return appEnv().DB.prepare(
    `SELECT ${JOURNEY_COLUMNS} FROM plans WHERE user_id = ? AND status = 'active'
     ORDER BY created_at DESC, rowid DESC LIMIT 1`,
  ).bind(userId).first<JourneyRecord>();
}

/**
 * Whether the user may record a take for this day of their journey now: any day on Pro, the days the
 * journey's rhythm has opened on Free. The server asks when a take is opened and again when it is uploaded.
 */
export async function mayRecordDay(user: AppUser, journey: Pick<JourneyRecord, "id" | "start_date" | "days">, dayNumber: number): Promise<boolean> {
  const days = await appEnv().DB.prepare(
    "SELECT day_number, completed_local_date FROM plan_days WHERE plan_id = ?",
  ).bind(journey.id).all<{ day_number: number; completed_local_date: string | null }>();
  const availability = getDayAvailability(dayNumber, journey.start_date, days.results, todayForUser(user), journey.days);
  return canRecordDay(availability, isPro(user, now().getTime()));
}

export function extensionForMime(mime: string): string {
  if (mime.includes("mp4")) return "mp4";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("webm")) return "webm";
  return "bin";
}
