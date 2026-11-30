import { deleteJourney } from "@/lib/recording-delete";
import { journeyRenameSchema } from "@/lib/schemas";
import { appEnv, getUserFromRequest, json } from "@/lib/server";

type RouteContext = { params: Promise<{ id: string }> };

/** Renames one of the user's journeys. Body: { name }. 200 { ok, name }; 400 invalid_name; 404 journey_not_found. */
export async function PATCH(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = journeyRenameSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid_name" }, 400);
  const renamed = await appEnv().DB.prepare("UPDATE plans SET name = ? WHERE id = ? AND user_id = ?")
    .bind(parsed.data.name, id, user.id).run();
  if (!renamed.meta.changes) return json({ error: "journey_not_found" }, 404);
  return json({ ok: true, name: parsed.data.name });
}

/**
 * Deletes one of the user's journeys with all its takes, their files and feedback, and gives the
 * storage back. 200 { ok }; 404 journey_not_found; 500 journey_delete_failed (safe to retry).
 */
export async function DELETE(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  try {
    const deleted = await deleteJourney(appEnv(), user.id, id);
    return deleted ? json({ ok: true }) : json({ error: "journey_not_found" }, 404);
  } catch (error) {
    console.error("Journey deletion failed", error);
    return json({ error: "journey_delete_failed" }, 500);
  }
}
