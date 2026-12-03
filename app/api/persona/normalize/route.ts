import { normalizePersona } from "@/lib/claude";
import { anthropicKey, appEnv, getUserFromRequest, json, reserveAiCall } from "@/lib/server";

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null) as { raw_text?: unknown } | null;
  const rawText = typeof body?.raw_text === "string" ? body.raw_text : "";
  if (rawText.length < 200 || rawText.length > 30_000) return json({ error: "invalid_persona_length" }, 400);
  if (!anthropicKey()) return json({ error: "ai_unavailable" }, 503);
  if (!(await reserveAiCall(user))) return json({ error: "ai_rate_limited" }, 429);
  try {
    return json({ persona: await normalizePersona(rawText, user.id) });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("Persona normalization failed", error);
    return json({ error: "ai_request_failed" }, 502);
  }
}
