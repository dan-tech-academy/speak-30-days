import { appEnv, getUserFromRequest, json } from "@/lib/server";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const recording = await appEnv().DB.prepare(
    "SELECT r2_key, mime_type FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready'",
  ).bind(id, user.id).first<{ r2_key: string; mime_type: string }>();
  if (!recording) return json({ error: "recording_not_found" }, 404);
  const bucket = appEnv().RECORDINGS;
  const metadata = await bucket.head(recording.r2_key);
  if (!metadata) return json({ error: "media_not_found" }, 404);
  const rangeHeader = request.headers.get("range");
  const commonHeaders = new Headers({
    "accept-ranges": "bytes",
    "content-type": recording.mime_type,
    "content-length": String(metadata.size),
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff",
  });
  if (!rangeHeader) {
    const object = await bucket.get(recording.r2_key);
    if (!object) return json({ error: "media_not_found" }, 404);
    return new Response(object.body, { headers: commonHeaders });
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
  if (!match) return new Response(null, { status: 416, headers: { "content-range": `bytes */${metadata.size}` } });
  let start = match[1] ? Number(match[1]) : 0;
  let end = match[2] ? Number(match[2]) : metadata.size - 1;
  if (!match[1] && match[2]) {
    const suffix = Number(match[2]);
    start = Math.max(0, metadata.size - suffix);
    end = metadata.size - 1;
  }
  if (!Number.isInteger(start) || !Number.isInteger(end) || start >= metadata.size || end < start) {
    return new Response(null, { status: 416, headers: { "content-range": `bytes */${metadata.size}` } });
  }
  end = Math.min(end, metadata.size - 1);
  const length = end - start + 1;
  const object = await bucket.get(recording.r2_key, { range: { offset: start, length } });
  if (!object) return json({ error: "media_not_found" }, 404);
  commonHeaders.set("content-length", String(length));
  commonHeaders.set("content-range", `bytes ${start}-${end}/${metadata.size}`);
  return new Response(object.body, { status: 206, headers: commonHeaders });
}
