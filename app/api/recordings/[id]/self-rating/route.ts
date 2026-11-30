import { now } from "@/lib/clock";
import { selfRatingSchema } from "@/lib/schemas";
import { appEnv, getUserFromRequest, json } from "@/lib/server";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * Saves how the speaker rated one of their takes; rating again replaces the answers. Body: confidence
 * (1 to 5), fluency (1 to 3), eye_contact (1 to 3). 200 { self_rating }; 400 invalid_self_rating;
 * 404 recording_not_found.
 */
export async function POST(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = selfRatingSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid_self_rating" }, 400);
  const { confidence, fluency, eye_contact: eyeContact } = parsed.data;
  const saved = await appEnv().DB.prepare(
    `INSERT INTO self_ratings(recording_id, user_id, confidence, fluency, eye_contact, created_at)
     SELECT id, user_id, ?, ?, ?, ? FROM recordings WHERE id = ? AND user_id = ? AND status = 'ready'
     ON CONFLICT(recording_id) DO UPDATE SET confidence = excluded.confidence, fluency = excluded.fluency,
       eye_contact = excluded.eye_contact`,
  ).bind(confidence, fluency, eyeContact, now().getTime(), id, user.id).run();
  if (!saved.meta.changes) return json({ error: "recording_not_found" }, 404);
  return json({ self_rating: parsed.data });
}
