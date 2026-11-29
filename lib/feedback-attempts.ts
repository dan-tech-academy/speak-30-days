/**
 * Settles an analysis attempt that stayed in processing too long (its Worker was cancelled, or it is still
 * running very slowly). A recording that already had results, such as an interrupted regeneration or coaching
 * retry, goes back to showing them; one without results is marked failed so the user can retry. Nothing changes
 * when the attempt moved on since `attemptUpdatedAt` was read. Returns the new status, or null in that case.
 */
export async function settleInterruptedAttempt(
  db: D1Database,
  recordingId: string,
  userId: string,
  attemptUpdatedAt: number,
  now = Date.now(),
): Promise<"ready" | "failed" | null> {
  const row = await db.prepare(
    `UPDATE recording_feedback
     SET status = CASE WHEN metrics_json IS NOT NULL THEN 'ready' ELSE 'failed' END,
         error = CASE WHEN metrics_json IS NOT NULL THEN error ELSE 'feedback_interrupted' END,
         updated_at = ?
     WHERE recording_id = ? AND user_id = ? AND status = 'processing' AND updated_at = ?
     RETURNING status`,
  ).bind(now, recordingId, userId, attemptUpdatedAt).first<{ status: "ready" | "failed" }>();
  return row?.status ?? null;
}
