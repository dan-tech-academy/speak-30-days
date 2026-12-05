import { createJourney } from "@/lib/journey-create";
import { journeyCreateSchema } from "@/lib/schemas";
import { getUserFromRequest, json } from "@/lib/server";

/**
 * Starts a journey. Body: goals (one or more goal keys), days (30, 60 or 90), take_seconds (60, 90 or
 * 120), language (default "en"), focus (default ""), speaking_style (speaking style keys, default none),
 * speaking_style_other (the style in the person's own words, at most 500 characters, default ""), and
 * optionally reminder_enabled, reminder_hour and timezone (the browser's). 201 { journey }; 400
 * invalid_journey, invalid_timezone or persona_required; 402 journey_limit on Free while a journey runs; 429
 * ai_rate_limited; 502 ai_request_failed; 503 ai_unavailable.
 */
export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null);
  const parsed = journeyCreateSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid_journey" }, 400);
  const result = await createJourney(user, parsed.data);
  return result.ok ? json({ journey: result.journey }, 201) : json({ error: result.error }, result.status);
}
