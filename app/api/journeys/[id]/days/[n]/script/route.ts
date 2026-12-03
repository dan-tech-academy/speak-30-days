import { writeDayScript } from "@/lib/day-script";
import { findJourney, getUserFromRequest, json } from "@/lib/server";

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
