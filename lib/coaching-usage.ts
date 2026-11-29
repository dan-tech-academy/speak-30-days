import { FREE_AI_RECORDINGS } from "./billing/plans";
import { isPro, type EntitledUser } from "./entitlements";

export type CoachingReservation =
  | { allowed: true; usageId: number; fresh: boolean }
  | { allowed: false; usageId: null; fresh: false };

/**
 * AI analyses the account has used on recordings other than `recordingId` (all of them when omitted).
 * Rows from before analyses were bound to recordings have no recording and always count.
 */
export async function freeAiUsage(db: D1Database, userId: string, recordingId: string | null = null): Promise<number> {
  const row = await db.prepare(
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
export async function reserveCoaching(
  db: D1Database,
  user: EntitledUser & { id: string },
  recordingId: string,
  now = Date.now(),
): Promise<CoachingReservation> {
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

/**
 * Gives a recording's analysis back after an attempt that produced nothing (missing audio, no speech, a
 * transcription error), whichever attempt first bound it, so a failed retry of an interrupted analysis never
 * strands the free one. The binding stays once any attempt has saved results for the recording, and while a
 * newer attempt on it is still running. A deleted recording is settled by its deletion (`releaseCoachingOnDelete`),
 * because deleting removes the saved results this check relies on. `attemptStartedAt` is the `updated_at` this
 * attempt wrote when it began.
 */
export async function releaseUnusedCoaching(
  db: D1Database,
  userId: string,
  recordingId: string,
  attemptStartedAt: number,
): Promise<void> {
  await db.prepare(
    `DELETE FROM coaching_usage
     WHERE user_id = ? AND recording_id = ?
       AND EXISTS (SELECT 1 FROM recordings r WHERE r.id = ? AND r.user_id = ?)
       AND NOT EXISTS (
         SELECT 1 FROM recording_feedback f
         WHERE f.recording_id = ? AND f.user_id = ?
           AND (f.metrics_json IS NOT NULL OR (f.status = 'processing' AND f.updated_at <> ?))
       )`,
  ).bind(userId, recordingId, recordingId, userId, recordingId, userId, attemptStartedAt).run();
}

/**
 * The statement to run in the batch that deletes a recording, before its feedback row goes. The analysis comes
 * back only if the recording never had results saved, so deleting an analysed take never refunds it, while a
 * take deleted before its analysis finished does not use the free one up. It acts only while the recording still
 * exists, so a second, concurrent deletion of the same take (whose batch runs after the first removed the
 * results) refunds nothing.
 */
export function releaseCoachingOnDelete(db: D1Database, userId: string, recordingId: string): D1PreparedStatement {
  return db.prepare(
    `DELETE FROM coaching_usage
     WHERE user_id = ? AND recording_id = ?
       AND EXISTS (SELECT 1 FROM recordings r WHERE r.id = ? AND r.user_id = ? AND r.status = 'ready')
       AND NOT EXISTS (
         SELECT 1 FROM recording_feedback f
         WHERE f.recording_id = ? AND f.user_id = ? AND f.metrics_json IS NOT NULL
       )`,
  ).bind(userId, recordingId, recordingId, userId, recordingId, userId);
}

/**
 * Binds a recording whose results were saved, even if an older failed attempt released its analysis. Nothing is
 * bound when the results were not saved, for example because the recording was deleted while the attempt ran.
 */
export async function keepCoachingBound(db: D1Database, userId: string, recordingId: string, now = Date.now()): Promise<void> {
  await db.prepare(
    `INSERT INTO coaching_usage(user_id, created_at, recording_id)
     SELECT ?, ?, ?
     WHERE NOT EXISTS (SELECT 1 FROM coaching_usage WHERE user_id = ? AND recording_id = ?)
       AND EXISTS (
         SELECT 1 FROM recording_feedback f
         WHERE f.recording_id = ? AND f.user_id = ? AND f.metrics_json IS NOT NULL
       )`,
  ).bind(userId, now, recordingId, userId, recordingId, recordingId, userId).run();
}
