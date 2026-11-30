import { deleteRecording } from "@/lib/recording-delete";
import { appEnv, getUserFromRequest, json } from "@/lib/server";

type RouteContext = { params: Promise<{ id: string }> };

/** Deletes one of the user's takes with its files and feedback; the day stays recorded. 200 { ok }; 404 recording_not_found. */
export async function DELETE(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const deleted = await deleteRecording(appEnv(), user.id, id);
  return deleted ? json({ ok: true }) : json({ error: "recording_not_found" }, 404);
}
