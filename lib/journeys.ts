/**
 * Loaders for the journey screens (server only). Each returns what its artboards display; journeys and
 * takes are looked up together with the signed-in user, so another person's id loads nothing. Times are
 * epoch milliseconds, dates are YYYY-MM-DD in the user's time zone, and lengths are milliseconds unless
 * a field says otherwise; lib/format.ts turns them into the design's strings.
 */
import { now } from "./clock";
import { appEnv, findJourney, freeAiUsage, type AppUser, type JourneyRecord } from "./server";
import { canRecordDay, dateInTimezone, dayStates, getDayAvailability, type Availability, type DayState } from "./progress";
import { canStartJourney, isPro, proSource, proUntil } from "./entitlements";
import { msUntilLocalMidnight } from "./format";
import { baseLanguage, countSpokenUnits, usesCharacterUnits } from "./speaking-rate";
import { parseStoredMetrics } from "./speech-metrics";
import { coachNote, takeFeedback, type TakeFeedback } from "./feedback-view";
import { fillersPerMinute } from "./progress-summary";
import { paceVerdict, type PaceVerdict } from "./pace";
import { feedbackAccess } from "./billing/ai-access";
import { PLANS, yearlySavingsPercent } from "./billing/plans";
import { polarCheckoutConfig, sepayConfig } from "./billing/config";
import { requestCountry, vietQrAvailable } from "./country";
import { readProfile, type SpeakerProfile } from "./profile-rules";

/** The journey every journey screen names in its bar. */
export type JourneyHeader = {
  id: string;
  name: string;
  /** 30, 60 or 90. */
  days: number;
  /** 60, 90 or 120. */
  take_seconds: number;
  /** Script language, a BCP-47 code. */
  language: string;
  status: "active" | "finished";
};

type DayRow = {
  day_number: number;
  week_number: number;
  week_title: string;
  title: string;
  goal: string;
  script: string | null;
  completed_local_date: string | null;
};

type TakeRow = {
  id: string;
  day_number: number;
  kind: "audio" | "video";
  mime_type: string;
  duration_ms: number | null;
  created_at: number;
  /** 1 when the take has its GIF preview (lib/take-preview.ts), else 0. */
  has_preview: number;
  feedback_status: "processing" | "ready" | "failed" | null;
  metrics_json: string | null;
  feedback_json: string | null;
  confidence: number | null;
  fluency: number | null;
  eye_contact: number | null;
};

/** A ready take with its number within its day (take 1 is the first recorded). */
type NumberedTake = TakeRow & { take_number: number };

function header(journey: JourneyRecord): JourneyHeader {
  return {
    id: journey.id,
    name: journey.name,
    days: journey.days,
    take_seconds: journey.take_seconds,
    language: journey.language,
    status: journey.status,
  };
}

async function listDayRows(planId: string): Promise<DayRow[]> {
  const rows = await appEnv().DB.prepare(
    `SELECT day_number, week_number, week_title, title, goal, script, completed_local_date
     FROM plan_days WHERE plan_id = ? ORDER BY day_number`,
  ).bind(planId).all<DayRow>();
  return rows.results;
}

/** Ready takes of a journey, oldest first, numbered within their day. */
async function listTakes(userId: string, planId: string): Promise<NumberedTake[]> {
  const rows = await appEnv().DB.prepare(
    `SELECT r.id, r.day_number, r.kind, r.mime_type, r.duration_ms, r.created_at,
       r.preview_r2_key IS NOT NULL AS has_preview,
       f.status AS feedback_status, f.metrics_json, f.feedback_json,
       s.confidence, s.fluency, s.eye_contact
     FROM recordings r
     LEFT JOIN recording_feedback f ON f.recording_id = r.id
     LEFT JOIN self_ratings s ON s.recording_id = r.id
     WHERE r.user_id = ? AND r.plan_id = ? AND r.status = 'ready'
     ORDER BY r.day_number, r.created_at, r.rowid`,
  ).bind(userId, planId).all<TakeRow>();
  const counters = new Map<number, number>();
  return rows.results.map((row) => {
    const takeNumber = (counters.get(row.day_number) ?? 0) + 1;
    counters.set(row.day_number, takeNumber);
    return { ...row, take_number: takeNumber };
  });
}

function totalMinutes(takes: TakeRow[]): number {
  return Math.round(takes.reduce((total, take) => total + (take.duration_ms ?? 0), 0) / 60_000);
}

/** The latest take of each day that passes `keep`, by day number. */
function latestByDay(takes: NumberedTake[], keep: (take: NumberedTake) => boolean = () => true): Map<number, NumberedTake> {
  const latest = new Map<number, NumberedTake>();
  for (const take of takes) if (keep(take)) latest.set(take.day_number, take);
  return latest;
}

async function displayName(userId: string): Promise<string | null> {
  const row = await appEnv().DB.prepare(
    "SELECT json_extract(profile_json, '$.display_name') AS name FROM personas WHERE user_id = ?",
  ).bind(userId).first<{ name: string | null }>();
  return row?.name?.trim() || null;
}

function mediaAvailable(): boolean {
  return Boolean(appEnv().MEDIA_WORKFLOW);
}

// ---------------------------------------------------------------- Today

/** One running journey on Today. */
export type TodayJourney = {
  id: string;
  name: string;
  /** Total days ("Day 9 of 30"). */
  days: number;
  /** Ready takes, for "Its 12 takes are deleted too." */
  takes: number;
} & (
  /** A day waits today: "Day 9 of 30: <title>" and "Record Day 9". */
  | { state: "waiting"; day_number: number; day_title: string }
  /** Recorded today: "Day 9 done", "Day 10 opens in 5 h 12 min", "Watch today's take". */
  | { state: "done"; day_number: number; take_id: string | null; next_day_number: number; opens_in_ms: number }
  /** Nothing to record until midnight without anything recorded today (a time zone moved back past the start date). */
  | { state: "opens"; next_day_number: number; opens_in_ms: number }
);

export type TodayView = {
  /** "Hi, Dan": the name in the speaker profile. */
  name: string | null;
  is_pro: boolean;
  /** Running journeys, oldest first. Empty: "Start your next journey." */
  journeys: TodayJourney[];
  /** The "Remind me at 8:00 PM" switch. */
  reminder: { enabled: boolean; hour: number };
  /** False on Free while a journey runs: "New journey" opens the upgrade screen instead. */
  can_start_journey: boolean;
};

export async function loadToday(user: AppUser): Promise<TodayView> {
  const db = appEnv().DB;
  const at = now();
  const today = dateInTimezone(at, user.timezone);
  const journeys = await db.prepare(
    `SELECT id, name, days, start_date FROM plans WHERE user_id = ? AND status = 'active' ORDER BY created_at, rowid`,
  ).bind(user.id).all<{ id: string; name: string; days: number; start_date: string }>();
  const ids = JSON.stringify(journeys.results.map((journey) => journey.id));
  const [dayRows, takeCounts, name] = await Promise.all([
    db.prepare(
      `SELECT plan_id, day_number, title, completed_local_date FROM plan_days
       WHERE plan_id IN (SELECT value FROM json_each(?)) ORDER BY plan_id, day_number`,
    ).bind(ids).all<{ plan_id: string; day_number: number; title: string; completed_local_date: string | null }>(),
    db.prepare(
      `SELECT plan_id, COUNT(*) AS takes FROM recordings
       WHERE user_id = ? AND status = 'ready' AND plan_id IN (SELECT value FROM json_each(?)) GROUP BY plan_id`,
    ).bind(user.id, ids).all<{ plan_id: string; takes: number }>(),
    displayName(user.id),
  ]);
  const opensInMs = msUntilLocalMidnight(user.timezone, at);
  const entries = await Promise.all(journeys.results.map(async (journey): Promise<TodayJourney> => {
    const days = dayRows.results.filter((day) => day.plan_id === journey.id);
    const base = {
      id: journey.id,
      name: journey.name,
      days: journey.days,
      takes: takeCounts.results.find((row) => row.plan_id === journey.id)?.takes ?? 0,
    };
    const open = days.find((day) => getDayAvailability(day.day_number, journey.start_date, days, today, journey.days) === "available");
    if (open) return { ...base, state: "waiting", day_number: open.day_number, day_title: open.title };
    const next = days.find((day) => !day.completed_local_date);
    const nextDayNumber = next?.day_number ?? journey.days;
    const recordedToday = days.find((day) => day.completed_local_date === today);
    if (!recordedToday) return { ...base, state: "opens", next_day_number: nextDayNumber, opens_in_ms: opensInMs };
    const take = await db.prepare(
      `SELECT id FROM recordings WHERE user_id = ? AND plan_id = ? AND day_number = ? AND status = 'ready'
       ORDER BY created_at DESC, rowid DESC LIMIT 1`,
    ).bind(user.id, journey.id, recordedToday.day_number).first<{ id: string }>();
    return {
      ...base,
      state: "done",
      day_number: recordedToday.day_number,
      take_id: take?.id ?? null,
      next_day_number: nextDayNumber,
      opens_in_ms: opensInMs,
    };
  }));
  return {
    name,
    is_pro: isPro(user, at.getTime()),
    journeys: entries,
    reminder: { enabled: Boolean(user.reminder_enabled), hour: user.reminder_hour },
    can_start_journey: canStartJourney(user, journeys.results.length, at.getTime()),
  };
}

// ---------------------------------------------------------------- Journeys

export type JourneyListItem = {
  id: string;
  name: string;
  days: number;
  /** "8 of 30 days". */
  recorded_days: number;
  takes: number;
  status: "active" | "finished";
  finished_at: number | null;
};

export type JourneysView = {
  is_pro: boolean;
  /** Running journeys oldest first, then finished ones, most recently finished first. */
  journeys: JourneyListItem[];
  can_start_journey: boolean;
};

export async function listJourneys(user: AppUser): Promise<JourneysView> {
  const rows = await appEnv().DB.prepare(
    `SELECT p.id, p.name, p.days, p.status, p.finished_at,
       (SELECT COUNT(*) FROM plan_days d WHERE d.plan_id = p.id AND d.completed_local_date IS NOT NULL) AS recorded_days,
       (SELECT COUNT(*) FROM recordings r WHERE r.plan_id = p.id AND r.user_id = p.user_id AND r.status = 'ready') AS takes
     FROM plans p WHERE p.user_id = ?
     ORDER BY p.status = 'finished',
       CASE WHEN p.status = 'active' THEN p.created_at ELSE -COALESCE(p.finished_at, p.created_at) END,
       p.rowid`,
  ).bind(user.id).all<JourneyListItem>();
  const at = now().getTime();
  return {
    is_pro: isPro(user, at),
    journeys: rows.results,
    can_start_journey: canStartJourney(user, rows.results.filter((journey) => journey.status === "active").length, at),
  };
}

// ---------------------------------------------------------------- Journey (plan)

export type JourneyDay = {
  day_number: number;
  title: string;
  state: DayState;
  /** Ready takes of the day ("2 takes"). */
  takes: number;
  /** Length of the day's latest take ("01:31"). */
  length_ms: number | null;
};

export type JourneyWeek = {
  week_number: number;
  /** "Tell a story", shown as "Week 2: Tell a story". */
  title: string;
  /** Days recorded in the week ("1/7" with `days.length`). */
  recorded: number;
  days: JourneyDay[];
};

export type JourneyView = {
  journey: JourneyHeader;
  is_pro: boolean;
  /** "8/30 days recorded". */
  recorded_days: number;
  /** "12 takes" and "17 minutes on camera". */
  takes: number;
  minutes: number;
  weeks: JourneyWeek[];
  /** The week of today's day (or of the day that opens next); the last week once every day is recorded. */
  current_week: number;
};

export async function loadJourney(user: AppUser, planId: string): Promise<JourneyView | null> {
  const journey = await findJourney(user.id, planId);
  if (!journey) return null;
  const [days, takes] = await Promise.all([listDayRows(journey.id), listTakes(user.id, journey.id)]);
  const today = dateInTimezone(now(), user.timezone);
  const states = dayStates(journey.start_date, days, today, journey.days);
  const latest = latestByDay(takes);
  const weeks: JourneyWeek[] = [];
  for (const day of days) {
    let week = weeks.find((item) => item.week_number === day.week_number);
    if (!week) {
      week = { week_number: day.week_number, title: day.week_title, recorded: 0, days: [] };
      weeks.push(week);
    }
    const state = states[day.day_number - 1] ?? "locked";
    if (state === "done") week.recorded += 1;
    week.days.push({
      day_number: day.day_number,
      title: day.title,
      state,
      takes: takes.filter((take) => take.day_number === day.day_number).length,
      length_ms: latest.get(day.day_number)?.duration_ms ?? null,
    });
  }
  const currentDay = days.find((day) => states[day.day_number - 1] !== "done");
  return {
    journey: header(journey),
    is_pro: isPro(user, now().getTime()),
    recorded_days: states.filter((state) => state === "done").length,
    takes: takes.length,
    minutes: totalMinutes(takes),
    weeks,
    current_week: currentDay?.week_number ?? weeks.at(-1)?.week_number ?? 1,
  };
}

// ---------------------------------------------------------------- Progress

export type ChartPoint = { day_number: number; value: number };
/** A chart over the days recorded so far; `latest` is the value in the tile header. */
export type ProgressChart = { points: ChartPoint[]; latest: number | null };

export type ProgressView = {
  journey: JourneyHeader;
  is_pro: boolean;
  takes: number;
  minutes: number;
  /** Self-rated confidence, 1 to 5, of each day's latest rated take. */
  confidence: ProgressChart;
  /** Seconds of each day's latest take; the target track is the journey's take length. */
  length: ProgressChart & { target: number };
  /** Filler words a minute, one decimal. */
  fillers: ProgressChart;
  /** Speaking rate against the latest analysed take's target ("target 140"). */
  pace: ProgressChart & { target: number | null; unit: "wpm" | "cpm" };
  long_pauses: ProgressChart;
  /** Percent of the script said. */
  on_script: ProgressChart;
  /** Free plots only day 1 in the four AI charts: "Free measures your first take. Pro measures every take." */
  ai_first_take_only: boolean;
};

function chart(points: ChartPoint[]): ProgressChart {
  return { points, latest: points.at(-1)?.value ?? null };
}

export async function loadProgress(user: AppUser, planId: string): Promise<ProgressView | null> {
  const journey = await findJourney(user.id, planId);
  if (!journey) return null;
  const takes = await listTakes(user.id, journey.id);
  const pro = isPro(user, now().getTime());
  const byDay = (map: Map<number, NumberedTake>) => [...map.values()].sort((a, b) => a.day_number - b.day_number);
  const rated = byDay(latestByDay(takes, (take) => take.confidence !== null));
  const lengths = byDay(latestByDay(takes, (take) => take.duration_ms !== null));
  const analysed = byDay(latestByDay(takes, (take) => take.feedback_status === "ready" && parseStoredMetrics(take.metrics_json) !== null))
    .filter((take) => pro || take.day_number === 1)
    .map((take) => ({ take, metrics: parseStoredMetrics(take.metrics_json)! }));
  const ai = (value: (entry: (typeof analysed)[number]) => number) => chart(analysed.map((entry) => ({ day_number: entry.take.day_number, value: value(entry) })));
  const lastAnalysed = analysed.at(-1)?.metrics;
  return {
    journey: header(journey),
    is_pro: pro,
    takes: takes.length,
    minutes: totalMinutes(takes),
    confidence: chart(rated.map((take) => ({ day_number: take.day_number, value: take.confidence! }))),
    length: { ...chart(lengths.map((take) => ({ day_number: take.day_number, value: Math.round(take.duration_ms! / 1000) }))), target: journey.take_seconds },
    fillers: ai(({ take, metrics }) => fillersPerMinute(metrics.filler_count, metrics.speaking_ms, metrics.duration_ms ?? take.duration_ms)),
    pace: { ...ai(({ metrics }) => metrics.rate), target: lastAnalysed?.target_rate ?? null, unit: lastAnalysed?.rate_unit ?? "wpm" },
    long_pauses: ai(({ metrics }) => metrics.long_pauses),
    on_script: ai(({ metrics }) => Math.round(metrics.script_coverage * 100)),
    ai_first_take_only: !pro,
  };
}

// ---------------------------------------------------------------- Takes

export type TakeTile = {
  id: string;
  day_number: number;
  day_title: string;
  /** "Take 2, Nov 28". */
  take_number: number;
  recorded_at: number;
  duration_ms: number | null;
  kind: "audio" | "video";
  /** The take has a GIF preview to show in place of the camera figure. */
  has_preview: boolean;
};

export type TakesView = {
  journey: JourneyHeader;
  timezone: string;
  /** Weeks that have takes, newest first, each with its takes newest first. */
  weeks: Array<{ week_number: number; title: string; takes: TakeTile[] }>;
  /** The day the empty state records ("Record Day 1"); null when no day is open. */
  open_day: number | null;
};

export async function loadTakes(user: AppUser, planId: string): Promise<TakesView | null> {
  const journey = await findJourney(user.id, planId);
  if (!journey) return null;
  const [days, takes] = await Promise.all([listDayRows(journey.id), listTakes(user.id, journey.id)]);
  const today = dateInTimezone(now(), user.timezone);
  const weeks: TakesView["weeks"] = [];
  for (const take of [...takes].reverse()) {
    const day = days.find((item) => item.day_number === take.day_number);
    if (!day) continue;
    let week = weeks.find((item) => item.week_number === day.week_number);
    if (!week) {
      week = { week_number: day.week_number, title: day.week_title, takes: [] };
      weeks.push(week);
    }
    week.takes.push({
      id: take.id,
      day_number: take.day_number,
      day_title: day.title,
      take_number: take.take_number,
      recorded_at: take.created_at,
      duration_ms: take.duration_ms,
      kind: take.kind,
      has_preview: Boolean(take.has_preview),
    });
  }
  weeks.sort((a, b) => b.week_number - a.week_number);
  const open = days.find((day) => getDayAvailability(day.day_number, journey.start_date, days, today, journey.days) === "available");
  return { journey: header(journey), timezone: user.timezone, weeks, open_day: open?.day_number ?? null };
}

// ---------------------------------------------------------------- A day: Prep and DayDetail

export type DayTake = {
  id: string;
  take_number: number;
  kind: "audio" | "video";
  /** The take has a GIF preview to show in place of the camera figure. */
  has_preview: boolean;
  mime_type: string;
  duration_ms: number | null;
  recorded_at: number;
  feedback: "none" | "processing" | "ready" | "failed";
  /** "152 wpm", "3 fillers" and "96% on script" once the take is analysed. */
  chips: { rate: number; rate_unit: "wpm" | "cpm"; fillers: number; on_script: number } | null;
  /** The coach's note on this take ("Coach: hold a full beat after your opening line."). */
  coach_note: string | null;
};

export type DayView = {
  journey: JourneyHeader;
  timezone: string;
  day: {
    day_number: number;
    title: string;
    /** "Today's skill: build the tension in the first 15 seconds." */
    skill: string;
    week_number: number;
    week_title: string;
    state: DayState;
    /** The journey's rhythm, the same for every plan: "locked" means the day has not opened yet. */
    availability: Availability;
    /** A take may be recorded for the day now: any day on Pro, the open and recorded days on Free. */
    recordable: boolean;
    script: string | null;
    /** "210 words": words, syllables for Vietnamese, characters for Chinese, Japanese, Korean and Thai. */
    script_units: number;
    script_unit: "word" | "syllable" | "char";
  };
  /** Yesterday's coach note: the note on the previous day's latest analysed take. */
  coach_note: string | null;
  /** Ready takes of the day, newest first ("2 takes"). */
  takes: DayTake[];
  /** Until the next local midnight, for a day that opens then. */
  opens_in_ms: number | null;
  is_pro: boolean;
  /** The journey's day to record today ("Record Day 9"); null when none is open, as once a new day was recorded today. */
  open_day_number: number | null;
  /** Clean-up of a take (Pro) is possible on this deployment. */
  media_available: boolean;
};

function unitOf(language: string): "word" | "syllable" | "char" {
  if (usesCharacterUnits(language)) return "char";
  return baseLanguage(language) === "vi" ? "syllable" : "word";
}

export async function loadDay(user: AppUser, planId: string, dayNumber: number): Promise<DayView | null> {
  const journey = await findJourney(user.id, planId);
  if (!journey || !Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > journey.days) return null;
  const [days, takes] = await Promise.all([listDayRows(journey.id), listTakes(user.id, journey.id)]);
  const day = days.find((item) => item.day_number === dayNumber);
  if (!day) return null;
  const at = now();
  const today = dateInTimezone(at, user.timezone);
  const states = dayStates(journey.start_date, days, today, journey.days);
  const state = states[dayNumber - 1] ?? "locked";
  const availability = getDayAvailability(dayNumber, journey.start_date, days, today, journey.days);
  const pro = isPro(user, at.getTime());
  const open = states.indexOf("today");
  const yesterday = [...takes].reverse()
    .find((take) => take.day_number === dayNumber - 1 && take.feedback_status === "ready" && coachNote(take.feedback_json));
  return {
    journey: header(journey),
    timezone: user.timezone,
    day: {
      day_number: day.day_number,
      title: day.title,
      skill: day.goal,
      week_number: day.week_number,
      week_title: day.week_title,
      state,
      availability,
      recordable: canRecordDay(availability, pro),
      script: day.script,
      script_units: day.script ? countSpokenUnits(day.script, journey.language) : 0,
      script_unit: unitOf(journey.language),
    },
    coach_note: yesterday ? coachNote(yesterday.feedback_json) : null,
    takes: takes.filter((take) => take.day_number === dayNumber).reverse().map((take) => {
      const metrics = take.feedback_status === "ready" ? parseStoredMetrics(take.metrics_json) : null;
      return {
        id: take.id,
        take_number: take.take_number,
        kind: take.kind,
        has_preview: Boolean(take.has_preview),
        mime_type: take.mime_type,
        duration_ms: take.duration_ms,
        recorded_at: take.created_at,
        feedback: take.feedback_status ?? "none",
        chips: metrics
          ? { rate: metrics.rate, rate_unit: metrics.rate_unit, fillers: metrics.filler_count, on_script: Math.round(metrics.script_coverage * 100) }
          : null,
        coach_note: take.feedback_status === "ready" ? coachNote(take.feedback_json) : null,
      };
    }),
    opens_in_ms: state === "midnight" ? msUntilLocalMidnight(user.timezone, at) : null,
    is_pro: pro,
    open_day_number: open >= 0 ? open + 1 : null,
    media_available: mediaAvailable(),
  };
}

// ---------------------------------------------------------------- A take: Feedback, or the self-rating on Free

export type SelfRating = { confidence: number; fluency: number; eye_contact: number };

export type TakeView = {
  journey: JourneyHeader;
  timezone: string;
  day: { day_number: number; title: string };
  /** "Day 9, take 1". */
  take: { id: string; take_number: number; kind: "audio" | "video"; has_preview: boolean; mime_type: string; duration_ms: number | null; recorded_at: number };
  /**
   * "feedback": the AI result, its progress, or a failure "Try again" can retry; "self_rating": the three
   * questions, shown on Free once the one free AI analysis is used elsewhere, also for a take whose own
   * analysis failed before that (it can no longer be asked for again).
   */
  mode: "feedback" | "self_rating";
  feedback: TakeFeedback;
  self_rating: SelfRating | null;
  /** The take holding the free AI analysis, for "See the AI feedback from Day 1"; null on Pro. */
  free_feedback_take: { id: string; plan_id: string; day_number: number } | null;
  is_pro: boolean;
  media_available: boolean;
};

export async function loadTake(user: AppUser, planId: string, takeId: string): Promise<TakeView | null> {
  const journey = await findJourney(user.id, planId);
  if (!journey) return null;
  const db = appEnv().DB;
  const row = await db.prepare(
    `SELECT r.id, r.day_number, r.kind, r.mime_type, r.duration_ms, r.created_at, d.title AS day_title,
       r.preview_r2_key IS NOT NULL AS has_preview,
       f.status AS feedback_status, f.metrics_json, f.feedback_json, f.transcript_json, f.error AS feedback_error,
       s.confidence, s.fluency, s.eye_contact
     FROM recordings r
     JOIN plan_days d ON d.plan_id = r.plan_id AND d.day_number = r.day_number
     LEFT JOIN recording_feedback f ON f.recording_id = r.id
     LEFT JOIN self_ratings s ON s.recording_id = r.id
     WHERE r.id = ? AND r.user_id = ? AND r.plan_id = ? AND r.status = 'ready'`,
  ).bind(takeId, user.id, journey.id).first<TakeRow & {
    day_title: string;
    transcript_json: string | null;
    feedback_error: string | null;
  }>();
  if (!row) return null;
  const number = await db.prepare(
    `SELECT COUNT(*) AS earlier FROM recordings
     WHERE user_id = ? AND plan_id = ? AND day_number = ? AND status = 'ready'
       AND (created_at < ? OR (created_at = ? AND rowid < (SELECT rowid FROM recordings WHERE id = ?)))`,
  ).bind(user.id, journey.id, row.day_number, row.created_at, row.created_at, row.id).first<{ earlier: number }>();
  const pro = isPro(user, now().getTime());
  const feedback = takeFeedback(
    row.feedback_status
      ? { status: row.feedback_status, metrics_json: row.metrics_json, feedback_json: row.feedback_json, transcript_json: row.transcript_json, error: row.feedback_error }
      : null,
    row.duration_ms,
  );
  const canAnalyse = feedbackAccess({
    isPro: pro,
    freeAiUsed: pro ? 0 : await freeAiUsage(user.id, row.id),
    recordingCoached: Boolean(row.feedback_json),
    regenerate: false,
  }) === "allowed";
  // The take that "See the AI feedback from Day N" opens: the first analysis that is ready, so a former
  // Pro member's failed analysis is never offered, and a take never links to itself.
  const freeTake = pro ? null : await db.prepare(
    `SELECT r.id, r.plan_id, r.day_number FROM coaching_usage c
     JOIN recordings r ON r.id = c.recording_id AND r.user_id = c.user_id AND r.status = 'ready'
     JOIN recording_feedback f ON f.recording_id = r.id AND f.status = 'ready'
     WHERE c.user_id = ? ORDER BY c.created_at LIMIT 1`,
  ).bind(user.id).first<{ id: string; plan_id: string; day_number: number }>();
  return {
    journey: header(journey),
    timezone: user.timezone,
    day: { day_number: row.day_number, title: row.day_title },
    take: {
      id: row.id,
      take_number: (number?.earlier ?? 0) + 1,
      kind: row.kind,
      has_preview: Boolean(row.has_preview),
      mime_type: row.mime_type,
      duration_ms: row.duration_ms,
      recorded_at: row.created_at,
    },
    mode: feedback.status === "ready" || feedback.status === "processing" || canAnalyse ? "feedback" : "self_rating",
    feedback,
    self_rating: row.confidence !== null && row.fluency !== null && row.eye_contact !== null
      ? { confidence: row.confidence, fluency: row.fluency, eye_contact: row.eye_contact }
      : null,
    free_feedback_take: freeTake ?? null,
    is_pro: pro,
    media_available: mediaAvailable(),
  };
}

// ---------------------------------------------------------------- A finished journey: Complete and ShareCard

type Ends<T> = { first: T | null; last: T | null };

/** Day 1's or the last day's latest take on Complete, with its GIF preview when it has one. */
export type TakeEnd = { day_number: number; take_id: string; duration_ms: number | null; has_preview: boolean };

export type CompleteView = {
  journey: JourneyHeader;
  /** "Dan". */
  name: string | null;
  is_pro: boolean;
  timezone: string;
  /** "30/30". */
  recorded_days: number;
  /** "37 takes", "44 minutes on camera". */
  takes: number;
  minutes: number;
  /** The latest take of day 1 and of the last day ("Day 1 01:52", "Day 30 01:29"). */
  first_take: TakeEnd | null;
  last_take: TakeEnd | null;
  /** "From Day 1 to Day 30": null where that day has no analysis or rating. */
  fillers_per_minute: Ends<number>;
  pace: Ends<PaceVerdict>;
  long_pauses: Ends<number>;
  confidence: Ends<number>;
};

export async function loadComplete(user: AppUser, planId: string): Promise<CompleteView | null> {
  const journey = await findJourney(user.id, planId);
  if (!journey || journey.status !== "finished") return null;
  const [takes, name, days] = await Promise.all([listTakes(user.id, journey.id), displayName(user.id), listDayRows(journey.id)]);
  const lastDay = journey.days;
  const latest = latestByDay(takes);
  const analysed = latestByDay(takes, (take) => take.feedback_status === "ready" && parseStoredMetrics(take.metrics_json) !== null);
  const rated = latestByDay(takes, (take) => take.confidence !== null);
  const metricsOf = (day: number) => {
    const take = analysed.get(day);
    return take ? { take, metrics: parseStoredMetrics(take.metrics_json)! } : null;
  };
  const ends = <T,>(read: (day: number) => T | null): Ends<T> => ({ first: read(1), last: read(lastDay) });
  const takeEnd = (day: number) => {
    const take = latest.get(day);
    return take ? { day_number: day, take_id: take.id, duration_ms: take.duration_ms, has_preview: Boolean(take.has_preview) } : null;
  };
  return {
    journey: header(journey),
    name,
    is_pro: isPro(user, now().getTime()),
    timezone: user.timezone,
    recorded_days: days.filter((day) => day.completed_local_date).length,
    takes: takes.length,
    minutes: totalMinutes(takes),
    first_take: takeEnd(1),
    last_take: takeEnd(lastDay),
    fillers_per_minute: ends((day) => {
      const entry = metricsOf(day);
      return entry ? fillersPerMinute(entry.metrics.filler_count, entry.metrics.speaking_ms, entry.metrics.duration_ms ?? entry.take.duration_ms) : null;
    }),
    pace: ends((day) => {
      const entry = metricsOf(day);
      return entry ? paceVerdict(entry.metrics.rate, entry.metrics.target_rate) : null;
    }),
    long_pauses: ends((day) => metricsOf(day)?.metrics.long_pauses ?? null),
    confidence: ends((day) => rated.get(day)?.confidence ?? null),
  };
}

export type ShareCardView = {
  /** "Dan". */
  name: string | null;
  journey: JourneyHeader;
  /** "30/30", one tile per day. */
  recorded_days: number;
  /** "44 min on camera". */
  minutes: number;
  /** "4.8 → 1.2 filler words a minute". */
  fillers_per_minute: Ends<number>;
  /** "2 → 4 confidence". */
  confidence: Ends<number>;
};

export async function loadShareCard(user: AppUser, planId: string): Promise<ShareCardView | null> {
  const complete = await loadComplete(user, planId);
  if (!complete) return null;
  return {
    name: complete.name,
    journey: complete.journey,
    recorded_days: complete.recorded_days,
    minutes: complete.minutes,
    fillers_per_minute: complete.fillers_per_minute,
    confidence: complete.confidence,
  };
}

// ---------------------------------------------------------------- Me

export type MeView = {
  /** "Dan"; its first letter is the avatar. */
  name: string | null;
  email: string;
  timezone: string;
  /** The speaker profile, as `loadSpeakerProfile` reads it; null before onboarding. */
  profile: SpeakerProfile | null;
  /** "Email at 8:00 PM" and its switch. */
  reminder: { enabled: boolean; hour: number };
  /** "Pro until Dec 29, 2026" with "Manage" (the Polar portal needs a Polar customer). */
  membership: {
    is_pro: boolean;
    pro_until: number | null;
    source: "polar" | "sepay" | "polar+sepay" | null;
    polar_customer: boolean;
  };
  /** Bytes stored and the quota; Pro's quota is PRO_QUOTA_BYTES, which has no limit. */
  storage: { used_bytes: number; quota_bytes: number };
};

/** A JSON list stored as text, or no items when it is not one. */
function storedList(value: unknown): unknown[] {
  if (typeof value !== "string") return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * The person's speaker profile as Me, setup's About step and Ready show it (`readProfile`), or null before
 * setup writes one. The goals of their journeys stand in for the goal picks of a profile written before
 * those. A stored profile that does not parse reads as empty, and the log names the account.
 */
export async function loadSpeakerProfile(userId: string): Promise<SpeakerProfile | null> {
  const row = await appEnv().DB.prepare(
    `SELECT profile_json, (SELECT json_group_array(goals) FROM plans WHERE user_id = personas.user_id) AS journey_goals
     FROM personas WHERE user_id = ?`,
  ).bind(userId).first<{ profile_json: string; journey_goals: string }>();
  if (!row) return null;
  let stored: unknown = null;
  try {
    stored = JSON.parse(row.profile_json);
  } catch (error) {
    console.error(`The speaker profile of ${userId} does not parse`, error);
  }
  return readProfile(stored, storedList(row.journey_goals).flatMap(storedList));
}

export async function loadMe(user: AppUser): Promise<MeView> {
  const profile = await loadSpeakerProfile(user.id);
  const at = now().getTime();
  return {
    name: profile?.name || null,
    email: user.email,
    timezone: user.timezone,
    profile,
    reminder: { enabled: Boolean(user.reminder_enabled), hour: user.reminder_hour },
    membership: {
      is_pro: isPro(user, at),
      pro_until: proUntil(user),
      source: proSource(user, at),
      polar_customer: Boolean(user.polar_customer_id),
    },
    storage: { used_bytes: user.storage_used_bytes, quota_bytes: user.storage_quota_bytes },
  };
}

// ---------------------------------------------------------------- Pro

export type ProView = {
  prices: { monthly: { usd: number; vnd: number }; yearly: { usd: number; vnd: number } };
  /** "Save 57%". */
  yearly_savings_percent: number;
  /** The visitor's country (cf-ipcountry; DEV_COUNTRY in development). */
  country: string | null;
  /** "Pay by VietQR": only for visitors in Vietnam, and only when SePay is configured. */
  vietqr: boolean;
  /** "Go Pro" by card through Polar is configured. */
  card: boolean;
  /** Null for a visitor who is not signed in. */
  membership: {
    is_pro: boolean;
    pro_until: number | null;
    source: "polar" | "sepay" | "polar+sepay" | null;
    /** A Polar subscription is in force: checkout and VietQR are refused until it ends. */
    polar_subscription_active: boolean;
  } | null;
};

export function loadPro(user: AppUser | null, headers: Headers): ProView {
  const bindings = appEnv();
  const country = requestCountry(headers, bindings);
  const at = now().getTime();
  return {
    prices: {
      monthly: { usd: PLANS.monthly.usd, vnd: PLANS.monthly.vnd },
      yearly: { usd: PLANS.yearly.usd, vnd: PLANS.yearly.vnd },
    },
    yearly_savings_percent: yearlySavingsPercent("usd"),
    country,
    vietqr: vietQrAvailable(country) && sepayConfig(bindings) !== null,
    card: polarCheckoutConfig(bindings) !== null,
    membership: user ? {
      is_pro: isPro(user, at),
      pro_until: proUntil(user),
      source: proSource(user, at),
      polar_subscription_active: Boolean(user.polar_subscription_id) && (user.polar_pro_until ?? 0) > at,
    } : null,
  };
}
