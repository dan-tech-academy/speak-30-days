import { appEnv, extensionForMime, getUserFromRequest, json } from "@/lib/server";

const MAX_ANALYSIS_AUDIO_BYTES = 10 * 1024 * 1024;
type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const contentLength = Number(request.headers.get("content-length"));
  if (!Number.isInteger(contentLength) || contentLength <= 0) return json({ error: "content_length_required" }, 411);
  if (contentLength > MAX_ANALYSIS_AUDIO_BYTES) return json({ error: "file_too_large" }, 413);
  const mimeType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
  if (!/^audio\/(webm|mp4|ogg)$/.test(mimeType)) return json({ error: "invalid_audio_type" }, 415);

  const bindings = appEnv();
  const recording = await bindings.DB.prepare(
    "SELECT kind, status, analysis_r2_key FROM recordings WHERE id = ? AND user_id = ?",
  ).bind(id, user.id).first<{ kind: string; status: string; analysis_r2_key: string | null }>();
  if (!recording) return json({ error: "recording_not_found" }, 404);
  if (recording.status !== "ready" || recording.kind !== "video" || recording.analysis_r2_key !== null) {
    return json({ error: "analysis_audio_conflict" }, 409);
  }
  if (!request.body) return json({ error: "empty_upload" }, 400);
  const body = await request.arrayBuffer();
  if (body.byteLength !== contentLength || body.byteLength > MAX_ANALYSIS_AUDIO_BYTES) {
    return json({ error: "invalid_upload_size" }, body.byteLength > MAX_ANALYSIS_AUDIO_BYTES ? 413 : 400);
  }

  // Each attempt writes a file of its own, so an attempt that loses to another removes only what it wrote.
  const key = `users/${user.id}/recordings/${id}/analysis-${crypto.randomUUID()}.${extensionForMime(mimeType)}`;
  await bindings.RECORDINGS.put(key, body, { httpMetadata: { contentType: mimeType } });
  const results = await bindings.DB.batch([
    bindings.DB.prepare(
      `UPDATE users SET storage_used_bytes = storage_used_bytes + ?
       WHERE id = ? AND storage_used_bytes + ? <= storage_quota_bytes
         AND EXISTS (SELECT 1 FROM recordings WHERE id = ? AND user_id = ?
           AND kind = 'video' AND status = 'ready' AND analysis_r2_key IS NULL)`,
    ).bind(body.byteLength, user.id, body.byteLength, id, user.id),
    bindings.DB.prepare(
      `UPDATE recordings SET analysis_r2_key = ?, analysis_size_bytes = ?
       WHERE id = ? AND user_id = ? AND kind = 'video' AND status = 'ready'
         AND analysis_r2_key IS NULL AND changes() > 0`,
    ).bind(key, body.byteLength, id, user.id),
  ]);
  if (!(results[0]?.meta.changes && results[1]?.meta.changes)) {
    // Another attempt stored its analysis audio first, the take went away, or the storage is full.
    const existing = await bindings.DB.prepare(
      "SELECT kind, status, analysis_r2_key FROM recordings WHERE id = ? AND user_id = ?",
    ).bind(id, user.id).first<{ kind: string; status: string; analysis_r2_key: string | null }>();
    if (existing?.analysis_r2_key !== key) await bindings.RECORDINGS.delete(key);
    const conflict = !existing || existing.analysis_r2_key !== null || existing.status !== "ready" || existing.kind !== "video";
    return conflict ? json({ error: "analysis_audio_conflict" }, 409) : json({ error: "quota_exceeded" }, 413);
  }
  return json({ ok: true, analysis_size_bytes: body.byteLength });
}
