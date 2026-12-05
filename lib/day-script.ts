import { generateScript, type ScriptJourney } from "./claude";
import { storedSpeakingStyle } from "./journey-rules";
import { profileForAi } from "./profile-rules";
import { getDayAvailability } from "./progress";
import { scriptBaseRequestSchema } from "./schemas";
import { SCRIPT_CLAIM_HEARTBEAT_MS, SCRIPT_CLAIM_STALE_MS, decideScriptRequest } from "./script-claim";
import { anthropicKey, appEnv, json, reserveAiCall, todayForUser, type AppUser, type JourneyRecord } from "./server";

type DayRow = {
  day_number: number;
  week_title: string;
  title: string;
  goal: string;
  script: string | null;
  script_started_at: number | null;
  completed_local_date: string | null;
};

const WAIT_STEP_MS = 2_000;
const WAIT_LIMIT_MS = 150_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** What the AI reads of a journey when it writes, reviews or edits one of its scripts, its speaking style included. */
export function scriptJourney(journey: JourneyRecord): ScriptJourney {
  return {
    name: journey.name,
    focus: journey.focus,
    speaking_style: storedSpeakingStyle(journey.speaking_style),
    speaking_style_other: journey.speaking_style_other,
    take_seconds: journey.take_seconds,
  };
}

/**
 * Copies a day's current script into its takes that hold none of their own yet. Every write that replaces a
 * day's script runs this first, in the same batch: a take without a script was recorded with the day's current
 * one, so it keeps that text and its feedback still scores it against what was read. The copy is right even
 * when the statement after it then changes nothing.
 */
export function keepTakeScripts(db: D1Database, planId: string, dayNumber: number): D1PreparedStatement {
  return db.prepare(
    `UPDATE recordings SET script = (SELECT script FROM plan_days WHERE plan_id = ? AND day_number = ?)
     WHERE plan_id = ? AND day_number = ? AND script IS NULL`,
  ).bind(planId, dayNumber, planId, dayNumber);
}

/**
 * Writes, returns or rewrites the script of one day of the user's journey (the caller has checked that
 * the journey is theirs); any day someone opens gets its script, open or not. Query `regenerate=1` rewrites
 * it, with body `{ base }`, the script the page shows: the new script lands only while the stored one is
 * still `base`, and the day's takes keep the text they were recorded with. `prefetch=1` writes ahead only the
 * day that opens next, once the day before it is recorded. A claim on the day makes concurrent requests wait
 * for one generation instead of paying twice.
 */
export async function writeDayScript(request: Request, user: AppUser, journey: JourneyRecord, dayNumber: number): Promise<Response> {
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > journey.days) return json({ error: "invalid_day" }, 400);
  const params = new URL(request.url).searchParams;
  const regenerate = params.get("regenerate") === "1";
  const prefetch = params.get("prefetch") === "1";
  let base: string | null = null;
  if (regenerate) {
    const body = scriptBaseRequestSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return json({ error: "invalid_request" }, 400);
    base = body.data.base;
  }
  const db = appEnv().DB;

  const days = await db.prepare(
    `SELECT day_number, week_title, title, goal, script, script_started_at, completed_local_date
     FROM plan_days WHERE plan_id = ? ORDER BY day_number`,
  ).bind(journey.id).all<DayRow>();
  const day = days.results.find((row) => row.day_number === dayNumber);
  if (!day) return json({ error: "day_not_found" }, 404);

  const decision = decideScriptRequest({
    availability: getDayAvailability(dayNumber, journey.start_date, days.results, todayForUser(user), journey.days),
    previousCompleted: Boolean(days.results.find((row) => row.day_number === dayNumber - 1)?.completed_local_date),
    hasScript: Boolean(day.script),
    regenerate,
    prefetch,
  });
  if (decision.action === "reject") return json({ error: decision.error }, decision.status);
  if (decision.action === "return_existing") return json({ script: day.script });

  // A first script lands only on a day without one, and a Rewrite only on the script the page showed.
  const unchanged = "((? = 0 AND script IS NULL) OR (? = 1 AND script IS ?))";
  const rewriting = regenerate ? 1 : 0;
  const storedScript = async () => (await db.prepare("SELECT script FROM plan_days WHERE plan_id = ? AND day_number = ?")
    .bind(journey.id, dayNumber).first<{ script: string | null }>())?.script ?? null;
  // Claim the day so a concurrent page load or prefetch waits for this generation instead of paying twice.
  const claimDay = (at: number) => db.prepare(
    `UPDATE plan_days SET script_started_at = ?
     WHERE plan_id = ? AND day_number = ? AND ${unchanged}
       AND (script_started_at IS NULL OR script_started_at < ?)
     RETURNING day_number`,
  ).bind(at, journey.id, dayNumber, rewriting, rewriting, base, at - SCRIPT_CLAIM_STALE_MS).first();

  let claimed = await claimDay(Date.now());
  if (!claimed) {
    if (prefetch) return json({ status: "in_progress" }, 202);
    if (regenerate) {
      const script = await storedScript();
      return script === base ? json({ error: "script_in_progress" }, 409) : json({ error: "script_changed", script }, 409);
    }
    for (let waited = 0; waited < WAIT_LIMIT_MS && !claimed; waited += WAIT_STEP_MS) {
      await sleep(WAIT_STEP_MS);
      const current = await db.prepare("SELECT script, script_started_at FROM plan_days WHERE plan_id = ? AND day_number = ?")
        .bind(journey.id, dayNumber).first<{ script: string | null; script_started_at: number | null }>();
      if (current?.script) return json({ script: current.script });
      if (!current?.script_started_at || current.script_started_at < Date.now() - SCRIPT_CLAIM_STALE_MS) {
        claimed = await claimDay(Date.now());
      }
    }
    if (!claimed) return json({ error: "script_in_progress" }, 503);
  }

  const releaseClaim = () => db.prepare("UPDATE plan_days SET script_started_at = NULL WHERE plan_id = ? AND day_number = ?")
    .bind(journey.id, dayNumber).run();
  const personaRow = await db.prepare("SELECT profile_json FROM personas WHERE user_id = ?").bind(user.id).first<{ profile_json: string }>();
  if (!personaRow) { await releaseClaim(); return json({ error: "persona_required" }, 400); }
  if (!anthropicKey()) { await releaseClaim(); return json({ error: "ai_unavailable" }, 503); }
  if (!(await reserveAiCall(user))) { await releaseClaim(); return json({ error: "ai_rate_limited" }, 429); }
  // Keep the claim fresh while Claude writes, so a long generation is never mistaken for an abandoned one.
  const heartbeat = setInterval(() => {
    void db.prepare(
      "UPDATE plan_days SET script_started_at = ? WHERE plan_id = ? AND day_number = ? AND script_started_at IS NOT NULL",
    ).bind(Date.now(), journey.id, dayNumber).run().catch(() => undefined);
  }, SCRIPT_CLAIM_HEARTBEAT_MS);
  try {
    const previousTitles = days.results.filter((row) => row.day_number < dayNumber).map((row) => row.title);
    const result = await generateScript(
      profileForAi(JSON.parse(personaRow.profile_json)),
      journey.language,
      scriptJourney(journey),
      { day_number: day.day_number, week_title: day.week_title, title: day.title, goal: day.goal },
      previousTitles,
      user.id,
    );
    clearInterval(heartbeat);
    // The day's takes keep the script they were recorded with; the new one lands only if nothing replaced
    // the script while Claude wrote (a save on another device), and is dropped otherwise.
    const [, written] = await db.batch([
      keepTakeScripts(db, journey.id, dayNumber),
      db.prepare(`UPDATE plan_days SET script = ?, script_started_at = NULL WHERE plan_id = ? AND day_number = ? AND ${unchanged}`)
        .bind(result.script, journey.id, dayNumber, rewriting, rewriting, base),
    ]);
    if (!written.meta.changes) {
      await releaseClaim();
      if (regenerate) return json({ error: "script_changed", script: await storedScript() }, 409);
    }
    return json({ script: (await storedScript()) ?? result.script });
  } catch (error) {
    clearInterval(heartbeat);
    await releaseClaim();
    if (error instanceof Response) return error;
    console.error("Script generation failed", error);
    return json({ error: "ai_request_failed" }, 502);
  }
}
