import { releaseCoachingOnDelete } from "@/lib/coaching-usage";
import { appEnv, getUserFromRequest, json } from "@/lib/server";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const bindings = appEnv();
  const recording = await bindings.DB.prepare(
    "SELECT r2_key, size_bytes, analysis_size_bytes FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready'",
  ).bind(id, user.id).first<{ r2_key: string; size_bytes: number; analysis_size_bytes: number }>();
  if (!recording) return json({ error: "recording_not_found" }, 404);
  const version = await bindings.DB.prepare(
    "SELECT id, r2_key, size_bytes FROM recording_versions WHERE recording_id = ? AND user_id = ?",
  ).bind(id, user.id).first<{ id: string; r2_key: string | null; size_bytes: number }>();
  await bindings.RECORDINGS.delete(recording.r2_key);
  if (version?.r2_key) await bindings.RECORDINGS.delete(version.r2_key);
  if (version) {
    let cursor: string | undefined;
    do {
      const page = await bindings.RECORDINGS.list({ prefix: `work/${version.id}/`, cursor });
      if (page.objects.length) await bindings.RECORDINGS.delete(page.objects.map((object) => object.key));
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
  }
  await bindings.DB.batch([
    bindings.DB.prepare(
      `UPDATE users SET storage_used_bytes = MAX(0, storage_used_bytes - COALESCE(
         (SELECT size_bytes + analysis_size_bytes FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready'), 0
       ) - COALESCE(
         (SELECT SUM(size_bytes) FROM recording_versions WHERE recording_id = ? AND status = 'ready'), 0
       ))
         WHERE id = ? AND EXISTS (
         SELECT 1 FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready'
       )`,
    ).bind(id, user.id, id, user.id, id, user.id),
    // Settle the AI analysis while the feedback row still shows whether this take received results.
    releaseCoachingOnDelete(bindings.DB, user.id, id),
    bindings.DB.prepare("DELETE FROM recording_feedback WHERE recording_id = ? AND user_id = ?").bind(id, user.id),
    bindings.DB.prepare("DELETE FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready'").bind(id, user.id),
  ]);
  const prefix = `users/${user.id}/recordings/${id}/`;
  let cursor: string | undefined;
  do {
    const page = await bindings.RECORDINGS.list({ prefix, cursor });
    const keys = page.objects.filter((object) => object.key !== recording.r2_key).map((object) => object.key);
    if (keys.length) await bindings.RECORDINGS.delete(keys);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return json({ ok: true });
}
