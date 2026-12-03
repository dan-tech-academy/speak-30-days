import { waitUntil } from "cloudflare:workers";
import { appEnv, getUserFromRequest, json } from "@/lib/server";
import { MAX_PREVIEW_BYTES, firstFrameGif } from "@/lib/take-preview";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * The browser may keep a preview but asks again before each use, so a deleted take or a signed-out browser stops
 * showing it; an unchanged preview answers 304 from its row alone. A preview's file name is its version.
 */
const CACHE = "private, no-cache";

function entityTag(key: string, still: boolean): string {
  return `"${key.slice(key.lastIndexOf("/") + 1)}${still ? ":still" : ""}"`;
}

/** True when the browser already holds this version (If-None-Match lists it, weak or strong). */
function alreadyHeld(request: Request, tag: string): boolean {
  const held = request.headers.get("if-none-match");
  return held !== null && held.split(",").some((value) => value.trim().replace(/^W\//, "") === tag);
}

/**
 * Stores a ready video take's GIF preview (lib/take-preview.ts), once. Body: the GIF. 200 { ok, preview_size_bytes };
 * 404 recording_not_found; 409 preview_conflict (not a ready video take, or it has its preview);
 * 411, 413 file_too_large or quota_exceeded, 415 invalid_preview; 500 preview_save_failed.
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

  // Each attempt writes a file of its own, so an attempt that loses to another removes only what it wrote.
  const key = `users/${user.id}/recordings/${id}/preview-${crypto.randomUUID()}.gif`;
  const save = async () => {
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
    ]).catch((error: unknown) => {
      console.error("Preview finalization failed", error);
      return null;
    });
    if (results?.[0]?.meta.changes && results[1]?.meta.changes) return json({ ok: true, preview_size_bytes: body.byteLength });
    // The batch failed, another attempt stored its preview first, the take went away, or the storage is full.
    // When the take cannot be read, the file stays: it lies under the take's folder, which deleting the take clears.
    const existing = await bindings.DB.prepare(
      "SELECT kind, status, preview_r2_key FROM recordings WHERE id = ? AND user_id = ?",
    ).bind(id, user.id).first<{ kind: string; status: string; preview_r2_key: string | null }>();
    if (existing?.preview_r2_key !== key) await bindings.RECORDINGS.delete(key);
    if (!results) return json({ error: "preview_save_failed" }, 500);
    const conflict = !existing || existing.preview_r2_key !== null || existing.status !== "ready" || existing.kind !== "video";
    return conflict ? json({ error: "preview_conflict" }, 409) : json({ error: "quota_exceeded" }, 413);
  };
  // Once written, the file has to end up counted or removed. A request can stop part way when its client
  // disconnects, which would leave a file that nothing counts, so the attempt is handed to waitUntil and runs
  // to its end, as the analysis audio's does.
  const saved = save();
  waitUntil(saved);
  return saved;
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
  const still = new URL(request.url).searchParams.get("still") === "1";
  const tag = entityTag(recording.preview_r2_key, still);
  if (alreadyHeld(request, tag)) return new Response(null, { status: 304, headers: { etag: tag, "cache-control": CACHE } });
  const object = await bindings.RECORDINGS.get(recording.preview_r2_key);
  if (!object) return json({ error: "preview_not_found" }, 404);
  const headers = { "content-type": "image/gif", "cache-control": CACHE, etag: tag, "x-content-type-options": "nosniff" };
  if (!still) {
    return new Response(object.body, { headers: { ...headers, "content-length": String(object.size) } });
  }
  const firstFrame = firstFrameGif(new Uint8Array(await object.arrayBuffer()));
  if (!firstFrame) return json({ error: "preview_not_found" }, 404);
  return new Response(firstFrame, { headers: { ...headers, "content-length": String(firstFrame.length) } });
}
