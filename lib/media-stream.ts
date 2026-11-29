import { json } from "@/lib/server";

export async function streamMedia(
  request: Request,
  bucket: R2Bucket,
  key: string,
  mimeType: string,
  size: number,
  downloadName?: string,
): Promise<Response> {
  const commonHeaders = new Headers({
    "accept-ranges": "bytes",
    "content-type": mimeType,
    "content-length": String(size),
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff",
  });
  if (downloadName) {
    const safeName = downloadName.replace(/[^\w.-]+/g, "-");
    commonHeaders.set("content-disposition", `attachment; filename="${safeName}"`);
  }
  const rangeHeader = request.headers.get("range");
  if (!rangeHeader) {
    const object = await bucket.get(key);
    if (!object) return json({ error: "media_not_found" }, 404);
    return new Response(object.body, { headers: commonHeaders });
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
  if (!match) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  let start = match[1] ? Number(match[1]) : 0;
  let end = match[2] ? Number(match[2]) : size - 1;
  if (!match[1] && match[2]) {
    const suffix = Number(match[2]);
    start = Math.max(0, size - suffix);
    end = size - 1;
  }
  if (!Number.isInteger(start) || !Number.isInteger(end) || start >= size || end < start) {
    return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  }
  end = Math.min(end, size - 1);
  const length = end - start + 1;
  const object = await bucket.get(key, { range: { offset: start, length } });
  if (!object) return json({ error: "media_not_found" }, 404);
  commonHeaders.set("content-length", String(length));
  commonHeaders.set("content-range", `bytes ${start}-${end}/${size}`);
  return new Response(object.body, { status: 206, headers: commonHeaders });
}
