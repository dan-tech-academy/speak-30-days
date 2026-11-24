import { appEnv, getUserFromRequest, json } from "@/lib/server";
import { streamMedia } from "@/lib/media-stream";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const recording = await appEnv().DB.prepare(
    "SELECT r2_key, mime_type, size_bytes FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready'",
  ).bind(id, user.id).first<{ r2_key: string; mime_type: string; size_bytes: number }>();
  if (!recording) return json({ error: "recording_not_found" }, 404);
  const version = new URL(request.url).searchParams.get("version");
  if (version === "cleaned") {
    const cleaned = await appEnv().DB.prepare(
      `SELECT r2_key, mime_type, size_bytes FROM recording_versions
       WHERE recording_id = ? AND user_id = ? AND kind = 'cleaned' AND status = 'ready'`,
    ).bind(id, user.id).first<{ r2_key: string; mime_type: string; size_bytes: number }>();
    if (!cleaned) return json({ error: "version_not_found" }, 404);
    return streamMedia(request, appEnv().RECORDINGS, cleaned.r2_key, cleaned.mime_type, cleaned.size_bytes);
  }
  return streamMedia(request, appEnv().RECORDINGS, recording.r2_key, recording.mime_type, recording.size_bytes);
}
