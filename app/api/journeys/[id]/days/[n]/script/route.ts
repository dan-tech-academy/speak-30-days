import { writeDayScript } from "@/lib/day-script";
import { findJourney, getUserFromRequest, json } from "@/lib/server";

type RouteContext = { params: Promise<{ id: string; n: string }> };

/**
 * Writes or returns the script of day n of one of the user's journeys. Query: regenerate=1 rewrites it
 * while the day has no takes; prefetch=1 writes the next day ahead. 200 { script }; 202 { status:
 * "in_progress" } for a prefetch already running; 400 invalid_day or persona_required; 403 day_locked;
 * 404 journey_not_found or day_not_found; 409 has_recordings or script_in_progress; 429 ai_rate_limited;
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
