import { appEnv, getUserFromRequest, json } from "@/lib/server";
import { MAX_PREVIEW_BYTES, firstFrameGif } from "@/lib/take-preview";

type RouteContext = { params: Promise<{ id: string }> };

/** A take's preview never changes once stored, and the address goes with the take. */
const CACHE = "private, max-age=31536000, immutable";

/**
 * Stores a ready video take's GIF preview (lib/take-preview.ts), once. Body: the GIF. 200 { ok, preview_size_bytes };
 * 404 recording_not_found; 409 preview_conflict (not a ready video take, or it has its preview);
 * 411, 413 file_too_large or quota_exceeded, 415 invalid_preview.
 */
export async function PUT(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const contentLength = Number(request.headers.get("content-length"));
  if (!Number.isInteger(contentLength) || contentLength <= 0) return json({ error: "content_length_required" }, 411);
  if (contentLength > MAX_PREVIEW_BYTES) return json({ error: "file_too_large" }, 413);
  const mimeType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
  if (mimeType !== "image/gif") return json({ error: "invalid_preview" }, 415);

  const bindings = appEnv();
  const recording = await bindings.DB.prepare(
    "SELECT kind, status, preview_r2_key FROM recordings WHERE id = ? AND user_id = ?",
  ).bind(id, user.id).first<{ kind: string; status: string; preview_r2_key: string | null }>();
  if (!recording) return json({ error: "recording_not_found" }, 404);
  if (recording.status !== "ready" || recording.kind !== "video" || recording.preview_r2_key !== null) {
    return json({ error: "preview_conflict" }, 409);
  }
  if (!request.body) return json({ error: "empty_upload" }, 400);
  const body = await request.arrayBuffer();
  if (body.byteLength !== contentLength || body.byteLength > MAX_PREVIEW_BYTES) {
    return json({ error: "invalid_upload_size" }, body.byteLength > MAX_PREVIEW_BYTES ? 413 : 400);
  }
  // Only a well-formed GIF is kept: it is served back as an image, and its first frame is cut from it.
  if (!firstFrameGif(new Uint8Array(body))) return json({ error: "invalid_preview" }, 415);

  const key = `users/${user.id}/recordings/${id}/preview.gif`;
  await bindings.RECORDINGS.put(key, body, { httpMetadata: { contentType: "image/gif" } });
  const results = await bindings.DB.batch([
    bindings.DB.prepare(
      `UPDATE users SET storage_used_bytes = storage_used_bytes + ?
       WHERE id = ? AND storage_used_bytes + ? <= storage_quota_bytes
         AND EXISTS (SELECT 1 FROM recordings WHERE id = ? AND user_id = ?
           AND kind = 'video' AND status = 'ready' AND preview_r2_key IS NULL)`,
    ).bind(body.byteLength, user.id, body.byteLength, id, user.id),
    bindings.DB.prepare(
      `UPDATE recordings SET preview_r2_key = ?, preview_size_bytes = ?
       WHERE id = ? AND user_id = ? AND kind = 'video' AND status = 'ready'
         AND preview_r2_key IS NULL AND changes() > 0`,
    ).bind(key, body.byteLength, id, user.id),
  ]);
  if (!(results[0]?.meta.changes && results[1]?.meta.changes)) {
    // Another save stored the preview first (the same key, which stays), the take went away, or the storage is full.
    const existing = await bindings.DB.prepare(
      "SELECT kind, status, preview_r2_key FROM recordings WHERE id = ? AND user_id = ?",
    ).bind(id, user.id).first<{ kind: string; status: string; preview_r2_key: string | null }>();
    if (existing?.preview_r2_key !== key) await bindings.RECORDINGS.delete(key);
    const conflict = !existing || existing.preview_r2_key !== null || existing.status !== "ready" || existing.kind !== "video";
    return conflict ? json({ error: "preview_conflict" }, 409) : json({ error: "quota_exceeded" }, 413);
  }
  return json({ ok: true, preview_size_bytes: body.byteLength });
}

/** The take's GIF preview, or with `?still=1` its first frame alone (for reduced motion). 404 preview_not_found. */
export async function GET(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const bindings = appEnv();
  const recording = await bindings.DB.prepare(
    "SELECT preview_r2_key FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready' AND preview_r2_key IS NOT NULL",
  ).bind(id, user.id).first<{ preview_r2_key: string }>();
  if (!recording) return json({ error: "preview_not_found" }, 404);
  const object = await bindings.RECORDINGS.get(recording.preview_r2_key);
  if (!object) return json({ error: "preview_not_found" }, 404);
  const headers = { "content-type": "image/gif", "cache-control": CACHE, "x-content-type-options": "nosniff" };
  if (new URL(request.url).searchParams.get("still") !== "1") {
    return new Response(object.body, { headers: { ...headers, "content-length": String(object.size) } });
  }
  const still = firstFrameGif(new Uint8Array(await object.arrayBuffer()));
  if (!still) return json({ error: "preview_not_found" }, 404);
  return new Response(still, { headers: { ...headers, "content-length": String(still.length) } });
}
