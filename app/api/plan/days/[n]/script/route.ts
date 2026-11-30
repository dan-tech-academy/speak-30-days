import { writeDayScript } from "@/lib/day-script";
import { currentJourney, getUserFromRequest, json } from "@/lib/server";

type RouteContext = { params: Promise<{ n: string }> };

/**
 * The one-journey screens' script route: acts on the most recent running journey. New screens use
 * POST /api/journeys/[id]/days/[n]/script, which names the journey.
 */
export async function POST(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const journey = await currentJourney(user.id);
  if (!journey) return json({ error: "plan_required" }, 404);
  return writeDayScript(request, user, journey, Number((await context.params).n));
}
