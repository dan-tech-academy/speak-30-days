import type { z } from "zod";
import type { ScriptEditInput } from "./claude";
import { now } from "./clock";
import { keepTakeScripts } from "./day-script";
import { isPro } from "./entitlements";
import { profileForAi } from "./profile-rules";
import { SCRIPT_CLAIM_STALE_MS } from "./script-claim";
import { anthropicKey, appEnv, json, reserveAiCall, type AppUser, type JourneyRecord } from "./server";

/** A day of a journey as a save, a review or an edit of its script reads it. */
export type ScriptDayRow = {
  day_number: number;
  week_title: string;
  title: string;
  goal: string;
  script: string | null;
  script_started_at: number | null;
};

/** Why a change to a day's script cannot go ahead: answered as 409. */
export type ScriptConflict = { error: "script_in_progress" } | { error: "script_changed"; script: string | null };

export type ScriptSaveResult = { ok: true; script: string } | { ok: false; error: "day_not_found" } | ({ ok: false } & ScriptConflict);

export function loadScriptDay(db: D1Database, planId: string, dayNumber: number): Promise<ScriptDayRow | null> {
  return db.prepare(
    "SELECT day_number, week_title, title, goal, script, script_started_at FROM plan_days WHERE plan_id = ? AND day_number = ?",
  ).bind(planId, dayNumber).first<ScriptDayRow>();
}

/**
 * Whether a change made from `base` may go ahead: not while a generation holds the day (its claim is
 * fresh), and only while the stored script is still `base` byte for byte (null: the day has no script).
 */
export function scriptConflict(day: Pick<ScriptDayRow, "script" | "script_started_at">, base: string | null, at = Date.now()): ScriptConflict | null {
  if (day.script_started_at !== null && day.script_started_at >= at - SCRIPT_CLAIM_STALE_MS) return { error: "script_in_progress" };
  if (day.script !== base) return { error: "script_changed", script: day.script };
  return null;
}

/**
 * Saves a person's own edit of a day's script while the stored script is still `base` and no generation holds
 * the day; a null `base` saves onto a day that has no script yet. The day's takes keep the text they were
 * recorded with. `journey` is one the route found for the signed-in account (`findJourney`), never a bare id.
 * A later generation never overwrites the saved script: it claims only a day without one.
 */
export async function saveDayScript(
  db: D1Database,
  journey: Pick<JourneyRecord, "id">,
  dayNumber: number,
  script: string,
  base: string | null,
): Promise<ScriptSaveResult> {
  const at = Date.now();
  const save = db.prepare(
    `UPDATE plan_days SET script = ?
     WHERE plan_id = ? AND day_number = ? AND script IS ? AND (script_started_at IS NULL OR script_started_at < ?)`,
  ).bind(script, journey.id, dayNumber, base, at - SCRIPT_CLAIM_STALE_MS);
  // Saving the text already stored changes nothing, so its takes need no copy.
  const results = await db.batch(script === base ? [save] : [keepTakeScripts(db, journey.id, dayNumber), save]);
  if (results.at(-1)?.meta.changes) return { ok: true, script };
  const day = await loadScriptDay(db, journey.id, dayNumber);
  if (!day) return { ok: false, error: "day_not_found" };
  // No conflict left means a generation held the day and has just let it go: trying again will work.
  return { ok: false, ...(scriptConflict(day, base, at) ?? { error: "script_in_progress" }) };
}

/**
 * Answers a Pro account's AI request about a day's saved script, a review or an edit, after checks in an order
 * that spends nothing on a request that cannot succeed: the day, Pro, the body, that the saved script is still
 * the `base` the page shows and free, the persona, the key and the day's AI calls. `journey` is one the route
 * found for the account. `ask` makes the call; what it returns is the 200 answer.
 */
export async function answerScriptAi<B extends { base: string }>(
  request: Request,
  user: AppUser,
  journey: JourneyRecord,
  dayNumber: number,
  schema: z.ZodType<B>,
  ask: (input: ScriptEditInput, body: B) => Promise<object>,
  task: string,
): Promise<Response> {
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > journey.days) return json({ error: "invalid_day" }, 400);
  const db = appEnv().DB;
  const day = await loadScriptDay(db, journey.id, dayNumber);
  if (!day) return json({ error: "day_not_found" }, 404);
  if (!isPro(user, now().getTime())) return json({ error: "pro_required" }, 402);
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success) return json({ error: "invalid_request" }, 400);
  const conflict = scriptConflict(day, body.data.base);
  if (conflict) return json(conflict, 409);
  const personaRow = await db.prepare("SELECT profile_json FROM personas WHERE user_id = ?").bind(user.id).first<{ profile_json: string }>();
  if (!personaRow) return json({ error: "persona_required" }, 400);
  if (!anthropicKey()) return json({ error: "ai_unavailable" }, 503);
  if (!(await reserveAiCall(user))) return json({ error: "ai_rate_limited" }, 429);
  try {
    return json(await ask({
      persona: profileForAi(JSON.parse(personaRow.profile_json)),
      language: journey.language,
      journey: { name: journey.name, focus: journey.focus, take_seconds: journey.take_seconds },
      day: { day_number: day.day_number, week_title: day.week_title, title: day.title, goal: day.goal },
      script: body.data.base,
    }, body.data));
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(`${task} failed`, error);
    return json({ error: "ai_request_failed" }, 502);
  }
}
