import { writeDayScript } from "@/lib/day-script";
import { scriptSaveSchema } from "@/lib/schemas";
import { saveDayScript } from "@/lib/script-edit";
import { appEnv, findJourney, getUserFromRequest, json } from "@/lib/server";

type RouteContext = { params: Promise<{ id: string; n: string }> };

/**
 * Writes or returns the script of day n of one of the user's journeys, any day of it. Query: regenerate=1
 * rewrites it, with body { base }, the script the page shows (the day's takes keep the script they were
 * recorded with); prefetch=1 writes ahead only the day that opens next. 200 { script }; 202 { status:
 * "in_progress" } for a prefetch already running; 400 invalid_day, invalid_request or persona_required;
 * 403 day_locked for a prefetch further ahead; 404 journey_not_found or day_not_found; 409 script_changed
 * { script } when the stored script is no longer base, or script_in_progress; 429 ai_rate_limited;
 * 502 ai_request_failed; 503 ai_unavailable or script_in_progress.
 */
export async function POST(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id, n } = await context.params;
  const journey = await findJourney(user.id, id);
  if (!journey) return json({ error: "journey_not_found" }, 404);
  return writeDayScript(request, user, journey, Number(n));
}

/**
 * Saves the person's own edit of day n's script, on every plan. Body: { script, base }, where base is the
 * script the page started from (null on a day with no script yet), compared byte for byte. 200 { script },
 * the saved text, which the page sends as its next base; 400 invalid_day or invalid_script; 404
 * journey_not_found or day_not_found; 409 script_changed { script } with the newer text (null when the day has
 * none), which the person may save over with a second PATCH naming it as base, or script_in_progress while the
 * script is being written.
 */
export async function PATCH(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id, n } = await context.params;
  const journey = await findJourney(user.id, id);
  if (!journey) return json({ error: "journey_not_found" }, 404);
  const dayNumber = Number(n);
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > journey.days) return json({ error: "invalid_day" }, 400);
  const body = scriptSaveSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return json({ error: "invalid_script" }, 400);
  const saved = await saveDayScript(appEnv().DB, journey, dayNumber, body.data.script, body.data.base);
  if (saved.ok) return json({ script: saved.script });
  if (saved.error === "day_not_found") return json({ error: saved.error }, 404);
  return json(saved.error === "script_changed" ? { error: saved.error, script: saved.script } : { error: saved.error }, 409);
}
