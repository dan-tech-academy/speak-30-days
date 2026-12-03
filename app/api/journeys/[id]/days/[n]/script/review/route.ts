import { reviewScript } from "@/lib/claude";
import { scriptReviewRequestSchema } from "@/lib/schemas";
import { answerScriptAi } from "@/lib/script-edit";
import { findJourney, getUserFromRequest, json } from "@/lib/server";

type RouteContext = { params: Promise<{ id: string; n: string }> };

/**
 * Pro: Claude's review of day n's saved script. Body: { base }, the script the page shows. 200 { summary,
 * suggestions }, one sentence and 0 to 3 suggestions, each one sendable to `.../script/revise` as written;
 * 400 invalid_day, invalid_request or persona_required; 402 pro_required; 404 journey_not_found or
 * day_not_found; 409 script_changed { script } or script_in_progress; 429 ai_rate_limited (one of the day's
 * AI calls); 502 ai_request_failed; 503 ai_unavailable.
 */
export async function POST(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id, n } = await context.params;
  const journey = await findJourney(user.id, id);
  if (!journey) return json({ error: "journey_not_found" }, 404);
  return answerScriptAi(request, user, journey, Number(n), scriptReviewRequestSchema, (input) => reviewScript(input, user.id), "Script review");
}
