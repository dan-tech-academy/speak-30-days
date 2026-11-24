import { appEnv, getUserFromRequest, json } from "@/lib/server";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const bindings = appEnv();
  const recording = await bindings.DB.prepare(
    "SELECT r2_key, size_bytes FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready'",
  ).bind(id, user.id).first<{ r2_key: string; size_bytes: number }>();
  if (!recording) return json({ error: "recording_not_found" }, 404);
  await bindings.RECORDINGS.delete(recording.r2_key);
  await bindings.DB.batch([
    bindings.DB.prepare(
      `UPDATE users SET storage_used_bytes = MAX(0, storage_used_bytes - ?)
       WHERE id = ? AND EXISTS (
         SELECT 1 FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready'
       )`,
    ).bind(recording.size_bytes, user.id, id, user.id),
    bindings.DB.prepare("DELETE FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready'").bind(id, user.id),
  ]);
  return json({ ok: true });
}
