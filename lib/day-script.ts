import { generateScript } from "./claude";
import { getDayAvailability } from "./progress";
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

/**
 * Writes, returns or rewrites the script of one day of the user's journey (the caller has checked that
 * the journey is theirs). Query `regenerate=1` rewrites it while the day has no takes; `prefetch=1`
 * may write the next day ahead once the day before it is recorded. A claim on the day makes concurrent
 * requests wait for one generation instead of paying twice.
 */
export async function writeDayScript(request: Request, user: AppUser, journey: JourneyRecord, dayNumber: number): Promise<Response> {
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > journey.days) return json({ error: "invalid_day" }, 400);
  const params = new URL(request.url).searchParams;
  const regenerate = params.get("regenerate") === "1";
  const prefetch = params.get("prefetch") === "1";
  const db = appEnv().DB;

  const days = await db.prepare(
    `SELECT day_number, week_title, title, goal, script, script_started_at, completed_local_date
     FROM plan_days WHERE plan_id = ? ORDER BY day_number`,
  ).bind(journey.id).all<DayRow>();
  const day = days.results.find((row) => row.day_number === dayNumber);
  if (!day) return json({ error: "day_not_found" }, 404);
  const hasRecordings = regenerate
    ? Boolean(await db.prepare("SELECT 1 FROM recordings WHERE user_id = ? AND plan_id = ? AND day_number = ? LIMIT 1")
      .bind(user.id, journey.id, dayNumber).first())
    : false;

  const decision = decideScriptRequest({
    availability: getDayAvailability(dayNumber, journey.start_date, days.results, todayForUser(user), journey.days),
    previousCompleted: Boolean(days.results.find((row) => row.day_number === dayNumber - 1)?.completed_local_date),
    hasScript: Boolean(day.script),
    hasRecordings,
    regenerate,
    prefetch,
  });
  if (decision.action === "reject") return json({ error: decision.error }, decision.status);
  if (decision.action === "return_existing") return json({ script: day.script });

  // Claim the day so a concurrent page load or prefetch waits for this generation instead of paying twice.
  const claimDay = (at: number) => db.prepare(
    `UPDATE plan_days SET script_started_at = ?
     WHERE plan_id = ? AND day_number = ? AND (script IS NULL OR ? = 1)
       AND (script_started_at IS NULL OR script_started_at < ?)
     RETURNING day_number`,
  ).bind(at, journey.id, dayNumber, regenerate ? 1 : 0, at - SCRIPT_CLAIM_STALE_MS).first();

  let claimed = await claimDay(Date.now());
  if (!claimed) {
    if (prefetch) return json({ status: "in_progress" }, 202);
    if (regenerate) return json({ error: "script_in_progress" }, 409);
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
      JSON.parse(personaRow.profile_json),
      journey.language,
      { name: journey.name, focus: journey.focus, take_seconds: journey.take_seconds },
      { day_number: day.day_number, week_title: day.week_title, title: day.title, goal: day.goal },
      previousTitles,
    );
    clearInterval(heartbeat);
    // A rewrite never lands once a take exists: someone may have started recording on the old script.
    const written = await db.prepare(
      `UPDATE plan_days SET script = ?, script_started_at = NULL
       WHERE plan_id = ? AND day_number = ? AND (script IS NULL OR ? = 1)
         AND (? = 0 OR NOT EXISTS (
           SELECT 1 FROM recordings WHERE user_id = ? AND plan_id = ? AND day_number = ?
         ))`,
    ).bind(result.script, journey.id, dayNumber, regenerate ? 1 : 0, regenerate ? 1 : 0, user.id, journey.id, dayNumber).run();
    if (regenerate && !written.meta.changes) {
      await releaseClaim();
      return json({ error: "has_recordings" }, 409);
    }
    const saved = await db.prepare("SELECT script FROM plan_days WHERE plan_id = ? AND day_number = ?")
      .bind(journey.id, dayNumber).first<{ script: string }>();
    return json({ script: saved?.script ?? result.script });
  } catch (error) {
    clearInterval(heartbeat);
    await releaseClaim();
    if (error instanceof Response) return error;
    console.error("Script generation failed", error);
    return json({ error: "ai_request_failed" }, 502);
  }
}
