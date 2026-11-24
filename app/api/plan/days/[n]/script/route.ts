import { generateScript } from "@/lib/claude";
import { anthropicKey, appEnv, dayIsAvailable, getUserFromRequest, json, reserveAiCall } from "@/lib/server";

type RouteContext = { params: Promise<{ n: string }> };

export async function POST(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const dayNumber = Number((await context.params).n);
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 30) return json({ error: "invalid_day" }, 400);
  const bindings = appEnv();
  const plan = await bindings.DB.prepare("SELECT id, language FROM plans WHERE user_id = ? AND status = 'active'")
    .bind(user.id).first<{ id: string; language: string }>();
  if (!plan) return json({ error: "plan_required" }, 404);
  const day = await bindings.DB.prepare(
    "SELECT day_number, week_theme, title, goal, script FROM plan_days WHERE plan_id = ? AND day_number = ?",
  ).bind(plan.id, dayNumber).first<{ day_number: number; week_theme: string; title: string; goal: string; script: string | null }>();
  if (!day) return json({ error: "day_not_found" }, 404);
  const regenerate = new URL(request.url).searchParams.get("regenerate") === "1";
  const available = await dayIsAvailable(user, plan.id, dayNumber);
  if (!available) return json({ error: "day_locked" }, 403);
  if (day.script && !regenerate) return json({ script: day.script });
  if (regenerate) {
    const take = await bindings.DB.prepare(
      "SELECT 1 FROM recordings WHERE plan_id = ? AND day_number = ? LIMIT 1",
    ).bind(plan.id, dayNumber).first();
    if (take) return json({ error: "has_recordings" }, 409);
  }
  const [personaRow, previousRows] = await Promise.all([
    bindings.DB.prepare("SELECT profile_json FROM personas WHERE user_id = ?").bind(user.id).first<{ profile_json: string }>(),
    bindings.DB.prepare("SELECT title FROM plan_days WHERE plan_id = ? AND day_number < ? ORDER BY day_number")
      .bind(plan.id, dayNumber).all<{ title: string }>(),
  ]);
  if (!personaRow) return json({ error: "persona_required" }, 400);
  if (!anthropicKey()) return json({ error: "ai_unavailable" }, 503);
  if (!(await reserveAiCall(user))) return json({ error: "ai_rate_limited" }, 429);
  try {
    const result = await generateScript(
      JSON.parse(personaRow.profile_json), plan.language, day, previousRows.results.map((row) => row.title),
    );
    const updateSql = regenerate
      ? "UPDATE plan_days SET script = ? WHERE plan_id = ? AND day_number = ?"
      : "UPDATE plan_days SET script = ? WHERE plan_id = ? AND day_number = ? AND script IS NULL";
    await bindings.DB.prepare(updateSql).bind(result.script, plan.id, dayNumber).run();
    const saved = await bindings.DB.prepare("SELECT script FROM plan_days WHERE plan_id = ? AND day_number = ?")
      .bind(plan.id, dayNumber).first<{ script: string }>();
    return json({ script: saved?.script ?? result.script });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("Script generation failed", error);
    return json({ error: "ai_request_failed" }, 502);
  }
}
