import { generateJourney } from "./claude";
import { now } from "./clock";
import { canStartJourney, isPro } from "./entitlements";
import { FREE_ACTIVE_JOURNEYS } from "./billing/plans";
import { weekRanges, type JourneyDays, type JourneyGoal, type SpeakingStyle, type TakeSeconds } from "./journey-rules";
import { profileForAi } from "./profile-rules";
import { dateInTimezone } from "./progress";
import { anthropicKey, appEnv, reserveAiCall, type AppUser } from "./server";

/** What a new journey is made from; the route validates it with `journeyCreateSchema`. */
export type JourneyOptions = {
  goals: JourneyGoal[];
  days: JourneyDays;
  take_seconds: TakeSeconds;
  language: string;
  focus: string;
  /**
   * The speaking styles picked, in the order shown, and the person's own words on one line (Other): the journey
   * keeps them, and every AI call of the journey reads them. None when both are empty.
   */
  speaking_style: SpeakingStyle[];
  speaking_style_other: string;
  reminder_enabled?: boolean;
  reminder_hour?: number;
  /** The browser's time zone; the account's is kept when absent. */
  timezone?: string;
  /** The browser's key for this request: sent again, it returns the journey already written. */
  request_id?: string;
};

export type CreatedJourney = {
  id: string;
  name: string;
  start_date: string;
  days: number;
  take_seconds: number;
  language: string;
  weeks: Array<{ week_number: number; title: string; first_day: number; last_day: number }>;
};

export type CreateJourneyError =
  | "invalid_timezone"
  | "persona_required"
  | "journey_limit"
  | "ai_unavailable"
  | "ai_rate_limited"
  | "ai_request_failed";

export type CreateJourneyResult =
  | { ok: true; journey: CreatedJourney }
  | { ok: false; status: 400 | 402 | 429 | 502 | 503; error: CreateJourneyError };

function isTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** The journey a request with this key already wrote, as the request returned it then. */
async function journeyForRequest(db: D1Database, userId: string, requestId: string): Promise<CreatedJourney | null> {
  const plan = await db.prepare(
    "SELECT id, name, start_date, days, take_seconds, language FROM plans WHERE user_id = ? AND request_id = ?",
  ).bind(userId, requestId).first<Omit<CreatedJourney, "weeks">>();
  if (!plan) return null;
  const titles = await db.prepare(
    "SELECT week_number, MIN(week_title) AS title FROM plan_days WHERE plan_id = ? GROUP BY week_number",
  ).bind(plan.id).all<{ week_number: number; title: string }>();
  const titleOf = new Map(titles.results.map((row) => [row.week_number, row.title]));
  const weeks = weekRanges(plan.days as JourneyDays).map((range) => ({ ...range, title: titleOf.get(range.week_number) ?? "" }));
  return { ...plan, weeks };
}

/**
 * Writes a new journey with the AI (its name, week titles, and a title and skill for every day) and
 * stores it, starting today in the person's time zone. Free accounts run one journey at a time; the
 * limit is checked before the AI is asked and again, atomically, when the journey is stored.
 */
export async function createJourney(user: AppUser, options: JourneyOptions): Promise<CreateJourneyResult> {
  const timezone = options.timezone?.trim() || user.timezone;
  if (!isTimezone(timezone)) return { ok: false, status: 400, error: "invalid_timezone" };
  const db = appEnv().DB;
  const requestId = options.request_id ?? null;
  if (requestId) {
    const written = await journeyForRequest(db, user.id, requestId);
    if (written) return { ok: true, journey: written };
  }
  const personaRow = await db.prepare("SELECT profile_json FROM personas WHERE user_id = ?")
    .bind(user.id).first<{ profile_json: string }>();
  let persona: unknown;
  try {
    persona = personaRow ? profileForAi(JSON.parse(personaRow.profile_json)) : null;
  } catch {
    persona = null;
  }
  if (!persona) return { ok: false, status: 400, error: "persona_required" };

  const at = now();
  const active = await db.prepare("SELECT COUNT(*) AS count FROM plans WHERE user_id = ? AND status = 'active'")
    .bind(user.id).first<{ count: number }>();
  if (!canStartJourney(user, active?.count ?? 0, at.getTime())) return { ok: false, status: 402, error: "journey_limit" };
  if (!anthropicKey()) return { ok: false, status: 503, error: "ai_unavailable" };
  if (!(await reserveAiCall(user))) return { ok: false, status: 429, error: "ai_rate_limited" };

  let outline;
  try {
    outline = await generateJourney(persona, {
      goals: options.goals,
      focus: options.focus,
      speaking_style: options.speaking_style,
      speaking_style_other: options.speaking_style_other,
      language: options.language,
      days: options.days,
      take_seconds: options.take_seconds,
    }, user.id);
  } catch (error) {
    if (error instanceof Response && error.status === 503) return { ok: false, status: 503, error: "ai_unavailable" };
    console.error("Journey generation failed", error);
    return { ok: false, status: 502, error: "ai_request_failed" };
  }

  const weeks = weekRanges(options.days).map((range, index) => ({ ...range, title: outline.weeks[index].title }));
  const dayRows = outline.days.map((day) => {
    const week = weeks.find((item) => day.day_number <= item.last_day)!;
    return { day_number: day.day_number, week_number: week.week_number, week_title: week.title, title: day.title, goal: day.goal };
  });
  const id = crypto.randomUUID();
  const startDate = dateInTimezone(at, timezone);
  const unlimited = isPro(user, at.getTime()) ? 1 : 0;
  const results = await db.batch([
    db.prepare(
      `INSERT INTO plans(id, user_id, name, goals, days, take_seconds, language, focus, speaking_style, speaking_style_other,
         start_date, status, created_at, request_id)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?
       WHERE (? = 1 OR (SELECT COUNT(*) FROM plans WHERE user_id = ? AND status = 'active') < ?)
         AND (? IS NULL OR NOT EXISTS (SELECT 1 FROM plans WHERE user_id = ? AND request_id = ?))`,
    ).bind(
      id, user.id, outline.name, JSON.stringify(options.goals), options.days, options.take_seconds,
      options.language, options.focus, JSON.stringify(options.speaking_style), options.speaking_style_other,
      startDate, at.getTime(), requestId, unlimited, user.id, FREE_ACTIVE_JOURNEYS,
      requestId, user.id, requestId,
    ),
    db.prepare(
      `INSERT INTO plan_days(plan_id, day_number, week_number, week_title, title, goal)
       SELECT ?, json_extract(value, '$.day_number'), json_extract(value, '$.week_number'),
         json_extract(value, '$.week_title'), json_extract(value, '$.title'), json_extract(value, '$.goal')
       FROM json_each(?)
       WHERE EXISTS (SELECT 1 FROM plans WHERE id = ?)`,
    ).bind(id, JSON.stringify(dayRows), id),
    db.prepare(
      `UPDATE users SET timezone = ?, reminder_enabled = COALESCE(?, reminder_enabled),
         reminder_hour = COALESCE(?, reminder_hour)
       WHERE id = ? AND EXISTS (SELECT 1 FROM plans WHERE id = ?)`,
    ).bind(
      timezone,
      options.reminder_enabled === undefined ? null : Number(options.reminder_enabled),
      options.reminder_hour ?? null,
      user.id,
      id,
    ),
  ]);
  if (!results[0]?.meta.changes) {
    // Either the same request finished first (a reload while this one was writing), or Free's limit.
    const written = requestId ? await journeyForRequest(db, user.id, requestId) : null;
    return written ? { ok: true, journey: written } : { ok: false, status: 402, error: "journey_limit" };
  }
  return {
    ok: true,
    journey: {
      id,
      name: outline.name,
      start_date: startDate,
      days: options.days,
      take_seconds: options.take_seconds,
      language: options.language,
      weeks,
    },
  };
}
