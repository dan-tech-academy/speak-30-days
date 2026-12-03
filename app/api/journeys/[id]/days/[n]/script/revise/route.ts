import { reviseScript } from "@/lib/claude";
import { scriptReviseRequestSchema } from "@/lib/schemas";
import { answerScriptAi } from "@/lib/script-edit";
import { findJourney, getUserFromRequest, json } from "@/lib/server";

type RouteContext = { params: Promise<{ id: string; n: string }> };

/**
 * Pro: day n's saved script changed by Claude as asked. Body: { instruction, base }, the request (typed, a
 * suggestion's "Try it" or a quick request) and the script the page shows. 200 { script }, a proposal that
 * nothing stores: the page saves it through `PATCH .../script` when the person applies it. 400 invalid_day,
 * invalid_request or persona_required; 402 pro_required; 404 journey_not_found or day_not_found; 409
 * script_changed { script } or script_in_progress; 429 ai_rate_limited (one of the day's AI calls); 502
 * ai_request_failed; 503 ai_unavailable.
 */
export async function POST(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id, n } = await context.params;
  const journey = await findJourney(user.id, id);
  if (!journey) return json({ error: "journey_not_found" }, 404);
  return answerScriptAi(
    request, user, journey, Number(n), scriptReviseRequestSchema,
    (input, body) => reviseScript(input, body.instruction, user.id), "Script edit",
  );
}
