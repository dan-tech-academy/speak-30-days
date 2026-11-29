import { appEnv, extensionForMime, getUserFromRequest, json } from "@/lib/server";
import { streamMedia } from "@/lib/media-stream";

type RouteContext = { params: Promise<{ id: string }> };

function downloadName(dayNumber: number, createdAt: number, mimeType: string, cleaned: boolean) {
  const date = new Date(createdAt).toISOString().slice(0, 10);
  const extension = cleaned ? (mimeType.startsWith("video/") ? "mp4" : "m4a") : extensionForMime(mimeType);
  return `speak30-day${String(dayNumber).padStart(2, "0")}-${date}${cleaned ? "-cleaned" : ""}.${extension}`;
}

export async function GET(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const recording = await appEnv().DB.prepare(
    "SELECT r2_key, mime_type, size_bytes, day_number, created_at FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready'",
  ).bind(id, user.id).first<{ r2_key: string; mime_type: string; size_bytes: number; day_number: number; created_at: number }>();
  if (!recording) return json({ error: "recording_not_found" }, 404);
  const params = new URL(request.url).searchParams;
  const download = params.get("download") === "1";
  if (params.get("version") === "cleaned") {
    const cleaned = await appEnv().DB.prepare(
      `SELECT r2_key, mime_type, size_bytes FROM recording_versions
       WHERE recording_id = ? AND user_id = ? AND kind = 'cleaned' AND status = 'ready'`,
    ).bind(id, user.id).first<{ r2_key: string; mime_type: string; size_bytes: number }>();
    if (!cleaned) return json({ error: "version_not_found" }, 404);
    return streamMedia(request, appEnv().RECORDINGS, cleaned.r2_key, cleaned.mime_type, cleaned.size_bytes,
      download ? downloadName(recording.day_number, recording.created_at, cleaned.mime_type, true) : undefined);
  }
  return streamMedia(request, appEnv().RECORDINGS, recording.r2_key, recording.mime_type, recording.size_bytes,
    download ? downloadName(recording.day_number, recording.created_at, recording.mime_type, false) : undefined);
}
