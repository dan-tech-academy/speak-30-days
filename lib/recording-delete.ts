import { releaseCoachingOnDelete } from "./coaching-usage";

/** The bindings a deletion touches: the database and the recordings bucket. */
export type DeletionBindings = {
  DB: D1Database;
  RECORDINGS: Pick<R2Bucket, "delete" | "list">;
};

async function deletePrefix(bucket: DeletionBindings["RECORDINGS"], prefix: string, keep?: string): Promise<void> {
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix, cursor });
    const keys = page.objects.map((object) => object.key).filter((key) => key !== keep);
    if (keys.length) await bucket.delete(keys);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}

/**
 * Deletes one ready take of the user: the recording file, its analysis sidecar and GIF preview, its cleaned copy
 * and the clean-up work files, then its rows (feedback, versions and self-rating go with it), and gives the
 * storage back. An AI analysis that saved results for the take stays counted; one bound to the take
 * before any results were saved is given back. Returns false when no such take exists.
 */
export async function deleteRecording(bindings: DeletionBindings, userId: string, recordingId: string): Promise<boolean> {
  const { DB, RECORDINGS } = bindings;
  const recording = await DB.prepare(
    "SELECT r2_key FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready'",
  ).bind(recordingId, userId).first<{ r2_key: string }>();
  if (!recording) return false;
  const version = await DB.prepare(
    "SELECT id, r2_key FROM recording_versions WHERE recording_id = ? AND user_id = ?",
  ).bind(recordingId, userId).first<{ id: string; r2_key: string | null }>();
  await RECORDINGS.delete(recording.r2_key);
  if (version?.r2_key) await RECORDINGS.delete(version.r2_key);
  if (version) await deletePrefix(RECORDINGS, `work/${version.id}/`);
  await DB.batch([
    DB.prepare(
      `UPDATE users SET storage_used_bytes = MAX(0, storage_used_bytes - COALESCE(
         (SELECT size_bytes + analysis_size_bytes + preview_size_bytes FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready'), 0
       ) - COALESCE(
         (SELECT SUM(size_bytes) FROM recording_versions WHERE recording_id = ? AND status = 'ready'), 0
       ))
         WHERE id = ? AND EXISTS (
         SELECT 1 FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready'
       )`,
    ).bind(recordingId, userId, recordingId, userId, recordingId, userId),
    // Settle the AI analysis while the feedback row still shows whether this take received results.
    releaseCoachingOnDelete(DB, userId, recordingId),
    DB.prepare("DELETE FROM recording_feedback WHERE recording_id = ? AND user_id = ?").bind(recordingId, userId),
    DB.prepare("DELETE FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready'").bind(recordingId, userId),
  ]);
  // The analysis sidecar, the GIF preview and any other per-recording files live under this prefix.
  await deletePrefix(RECORDINGS, `users/${userId}/recordings/${recordingId}/`, recording.r2_key);
  return true;
}

/**
 * Deletes one of the user's journeys: every ready take goes through deleteRecording, so files and
 * storage are handled exactly as for a single take, then the plan goes with its days and any unfinished
 * uploads. An analysis that saved results is never given back. Returns false when the journey is not the user's.
 * A failure part way leaves the journey in place with fewer takes, so deleting again finishes the job.
 */
export async function deleteJourney(bindings: DeletionBindings, userId: string, planId: string): Promise<boolean> {
  const { DB } = bindings;
  const journey = await DB.prepare("SELECT id FROM plans WHERE id = ? AND user_id = ?")
    .bind(planId, userId).first<{ id: string }>();
  if (!journey) return false;
  const takes = await DB.prepare(
    "SELECT id, status, r2_key FROM recordings WHERE plan_id = ? AND user_id = ? ORDER BY created_at",
  ).bind(planId, userId).all<{ id: string; status: "pending" | "ready"; r2_key: string }>();
  for (const take of takes.results) {
    if (take.status === "ready") await deleteRecording(bindings, userId, take.id);
  }
  // An unfinished upload holds no storage yet but may already have written its file. If it is still
  // running, its finalize step finds the row gone and removes the file and its reservation itself.
  const pendingKeys = takes.results.filter((take) => take.status === "pending").map((take) => take.r2_key);
  if (pendingKeys.length) await bindings.RECORDINGS.delete(pendingKeys);
  await DB.prepare("DELETE FROM plans WHERE id = ? AND user_id = ?").bind(planId, userId).run();
  return true;
}
