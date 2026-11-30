// Loaders of the one-journey screens (dashboard, day, record, progress, library, account). They act on the
// person's most recent running journey; the journey screens use lib/journeys.ts.
import { appEnv, currentJourney, freeAiUsage, todayForUser, type AppUser } from "./server";
import { reconcileWorkflowVersion } from "./media-workflow";
import { getDayAvailability, type Availability } from "./progress";
import { isPro, proSource, proUntil } from "./entitlements";
import { FREE_AI_RECORDINGS } from "./billing/plans";
import { buildPoints, compareMetrics, type ProgressRow } from "./progress-summary";

export type PlanRow = { id: string; name: string; language: string; start_date: string; days: number; take_seconds: number };

export type PlanDay = {
  day_number: number;
  week_number: number;
  week_title: string;
  title: string;
  goal: string;
  completed_local_date: string | null;
  takes: number;
  has_script: boolean;
};

export type FeedbackSummary = {
  status: "processing" | "ready" | "failed";
  rate: number | null;
  rate_unit: "wpm" | "cpm" | null;
  target_rate: number | null;
  filler_count: number | null;
  script_coverage: number | null;
};

export type RecordingSummary = {
  id: string;
  plan_id: string;
  day_number: number;
  kind: "audio" | "video";
  mime_type: string;
  size_bytes: number;
  duration_ms: number | null;
  created_at: number;
  cleaned: { status: string; size_bytes: number | null } | null;
  feedback: FeedbackSummary | null;
  media_available: boolean;
  day_title: string | null;
  plan_status: string;
  plan_language: string;
};

export type CoachingStatus =
  | { unlimited: true }
  | { unlimited: false; limit: number; used: number; remaining: number; free_recording_id: string | null };

export type ViewerSummary = {
  email: string;
  timezone: string;
  is_pro: boolean;
  pro_until: number | null;
  pro_source: ReturnType<typeof proSource>;
  storage_used_bytes: number;
  storage_quota_bytes: number;
  reminder_enabled: boolean;
  reminder_hour: number;
};

export function viewerSummary(user: AppUser): ViewerSummary {
  return {
    email: user.email,
    timezone: user.timezone,
    is_pro: isPro(user),
    pro_until: proUntil(user),
    pro_source: proSource(user),
    storage_used_bytes: user.storage_used_bytes,
    storage_quota_bytes: user.storage_quota_bytes,
    reminder_enabled: Boolean(user.reminder_enabled),
    reminder_hour: user.reminder_hour,
  };
}

/** The person's most recent running journey. */
export async function getActivePlan(userId: string): Promise<PlanRow | null> {
  const journey = await currentJourney(userId);
  return journey
    ? { id: journey.id, name: journey.name, language: journey.language, start_date: journey.start_date, days: journey.days, take_seconds: journey.take_seconds }
    : null;
}

export async function listPlanDays(planId: string, userId: string): Promise<PlanDay[]> {
  const rows = await appEnv().DB.prepare(
    `SELECT d.day_number, d.week_number, d.week_title, d.title, d.goal, d.completed_local_date,
       d.script IS NOT NULL AS has_script,
       (SELECT COUNT(*) FROM recordings r WHERE r.user_id = ? AND r.plan_id = d.plan_id
         AND r.day_number = d.day_number AND r.status = 'ready') AS takes
     FROM plan_days d WHERE d.plan_id = ? ORDER BY d.day_number`,
  ).bind(userId, planId).all<Omit<PlanDay, "has_script"> & { has_script: number }>();
  return rows.results.map((row) => ({ ...row, has_script: Boolean(row.has_script) }));
}

export async function coachingStatus(user: AppUser, now = Date.now()): Promise<CoachingStatus> {
  if (isPro(user, now)) return { unlimited: true };
  const [used, bound] = await Promise.all([
    freeAiUsage(user.id),
    appEnv().DB.prepare(
      "SELECT recording_id FROM coaching_usage WHERE user_id = ? AND recording_id IS NOT NULL ORDER BY created_at LIMIT 1",
    ).bind(user.id).first<{ recording_id: string }>(),
  ]);
  return {
    unlimited: false,
    limit: FREE_AI_RECORDINGS,
    used,
    remaining: Math.max(0, FREE_AI_RECORDINGS - used),
    free_recording_id: bound?.recording_id ?? null,
  };
}

type RecordingRow = Omit<RecordingSummary, "cleaned" | "feedback" | "media_available"> & {
  cleaned_id: string | null;
  cleaned_status: string | null;
  cleaned_size_bytes: number | null;
  cleaned_updated_at: number | null;
  feedback_status: FeedbackSummary["status"] | null;
  feedback_metrics_json: string | null;
};

const RECORDING_SELECT = `SELECT r.id, r.plan_id, r.day_number, r.kind, r.mime_type, r.size_bytes, r.duration_ms, r.created_at,
    v.id AS cleaned_id, v.status AS cleaned_status, v.size_bytes AS cleaned_size_bytes,
    v.updated_at AS cleaned_updated_at,
    f.status AS feedback_status, f.metrics_json AS feedback_metrics_json,
    d.title AS day_title, p.status AS plan_status, p.language AS plan_language
   FROM recordings r
   JOIN plans p ON p.id = r.plan_id
   LEFT JOIN plan_days d ON d.plan_id = r.plan_id AND d.day_number = r.day_number
   LEFT JOIN recording_versions v ON v.recording_id = r.id AND v.kind = 'cleaned'
   LEFT JOIN recording_feedback f ON f.recording_id = r.id`;

function feedbackSummary(status: FeedbackSummary["status"] | null, metricsJson: string | null): FeedbackSummary | null {
  if (!status) return null;
  let metrics: { rate?: number; rate_unit?: "wpm" | "cpm"; target_rate?: number; filler_count?: number; script_coverage?: number } = {};
  try { metrics = JSON.parse(metricsJson || "{}"); } catch { /* malformed metrics are omitted */ }
  return {
    status,
    rate: metrics.rate ?? null,
    rate_unit: metrics.rate_unit ?? null,
    target_rate: metrics.target_rate ?? null,
    filler_count: metrics.filler_count ?? null,
    script_coverage: metrics.script_coverage ?? null,
  };
}

async function toSummaries(rows: RecordingRow[], userId: string): Promise<RecordingSummary[]> {
  const mediaAvailable = Boolean(appEnv().MEDIA_WORKFLOW);
  return Promise.all(rows.map(async (row) => {
    let cleanedStatus = row.cleaned_status;
    if (row.cleaned_id && typeof row.cleaned_updated_at === "number"
      && (cleanedStatus === "queued" || cleanedStatus === "processing")) {
      const version = await reconcileWorkflowVersion({
        id: row.cleaned_id,
        status: cleanedStatus,
        updated_at: row.cleaned_updated_at,
      }, userId);
      cleanedStatus = version.status;
    }
    return {
      id: row.id,
      plan_id: row.plan_id,
      day_number: row.day_number,
      kind: row.kind,
      mime_type: row.mime_type,
      size_bytes: row.size_bytes,
      duration_ms: row.duration_ms,
      created_at: row.created_at,
      day_title: row.day_title,
      plan_status: row.plan_status,
      plan_language: row.plan_language,
      media_available: mediaAvailable,
      cleaned: cleanedStatus ? { status: cleanedStatus, size_bytes: row.cleaned_size_bytes } : null,
      feedback: feedbackSummary(row.feedback_status, row.feedback_metrics_json),
    };
  }));
}

export async function listRecordings(user: AppUser): Promise<RecordingSummary[]> {
  const rows = await appEnv().DB.prepare(
    `${RECORDING_SELECT} WHERE r.user_id = ? AND r.status = 'ready' ORDER BY r.created_at DESC`,
  ).bind(user.id).all<RecordingRow>();
  return toSummaries(rows.results, user.id);
}

export async function listDayRecordings(user: AppUser, planId: string, dayNumber: number): Promise<RecordingSummary[]> {
  const rows = await appEnv().DB.prepare(
    `${RECORDING_SELECT} WHERE r.user_id = ? AND r.plan_id = ? AND r.day_number = ? AND r.status = 'ready'
     ORDER BY r.created_at DESC`,
  ).bind(user.id, planId, dayNumber).all<RecordingRow>();
  return toSummaries(rows.results, user.id);
}

export type DashboardData = {
  plan: PlanRow;
  display_name: string | null;
  days: PlanDay[];
  today: string;
  completed_count: number;
  completed_today: boolean;
  next_day: PlanDay | null;
  upcoming_day: PlanDay | null;
  coaching: CoachingStatus;
  viewer: ViewerSummary;
};

export async function loadDashboard(user: AppUser): Promise<DashboardData | null> {
  const plan = await getActivePlan(user.id);
  if (!plan) return null;
  const [days, coaching, persona] = await Promise.all([
    listPlanDays(plan.id, user.id),
    coachingStatus(user),
    appEnv().DB.prepare("SELECT json_extract(profile_json, '$.display_name') AS display_name FROM personas WHERE user_id = ?")
      .bind(user.id).first<{ display_name: string | null }>(),
  ]);
  const today = todayForUser(user);
  const status = (day: PlanDay) => getDayAvailability(day.day_number, plan.start_date, days, today, plan.days);
  const completed = days.filter((day) => day.completed_local_date);
  const lastCompleted = completed.at(-1);
  return {
    plan,
    display_name: persona?.display_name?.trim() || null,
    days,
    today,
    completed_count: completed.length,
    completed_today: days.some((day) => day.completed_local_date === today),
    next_day: days.find((day) => status(day) === "available") ?? null,
    upcoming_day: lastCompleted ? days.find((day) => day.day_number === lastCompleted.day_number + 1) ?? null : null,
    coaching,
    viewer: viewerSummary(user),
  };
}

export type DayData = {
  plan: PlanRow;
  day: PlanDay & { script: string | null };
  status: Availability;
  today: string;
  previous_completed_local_date: string | null;
  takes: RecordingSummary[];
  total_days: number;
  coaching: CoachingStatus;
  viewer: ViewerSummary;
  media_available: boolean;
};

export async function loadDay(user: AppUser, dayNumber: number): Promise<DayData | null> {
  const plan = await getActivePlan(user.id);
  if (!plan || !Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > plan.days) return null;
  const [days, script, takes, coaching] = await Promise.all([
    listPlanDays(plan.id, user.id),
    appEnv().DB.prepare("SELECT script FROM plan_days WHERE plan_id = ? AND day_number = ?")
      .bind(plan.id, dayNumber).first<{ script: string | null }>(),
    listDayRecordings(user, plan.id, dayNumber),
    coachingStatus(user),
  ]);
  const day = days.find((item) => item.day_number === dayNumber);
  if (!day) return null;
  const today = todayForUser(user);
  return {
    plan,
    day: { ...day, script: script?.script ?? null },
    status: getDayAvailability(dayNumber, plan.start_date, days, today, plan.days),
    today,
    previous_completed_local_date: days.find((item) => item.day_number === dayNumber - 1)?.completed_local_date ?? null,
    takes,
    total_days: days.length,
    coaching,
    viewer: viewerSummary(user),
    media_available: Boolean(appEnv().MEDIA_WORKFLOW),
  };
}

export async function loadProgress(user: AppUser) {
  const plan = await getActivePlan(user.id);
  if (!plan) return { plan: null } as const;
  const bindings = appEnv();
  const [dayRows, recordingRows, readyRecordingRow] = await Promise.all([
    bindings.DB.prepare(
      `SELECT day_number, title, completed_local_date
       FROM plan_days WHERE plan_id = ? ORDER BY day_number ASC`,
    ).bind(plan.id).all<{ day_number: number; title: string; completed_local_date: string | null }>(),
    bindings.DB.prepare(
      `SELECT r.id, r.day_number, r.kind, r.duration_ms, r.created_at, f.metrics_json, f.feedback_json
       FROM recordings r
       JOIN recording_feedback f ON f.recording_id = r.id
       WHERE r.user_id = ? AND r.plan_id = ? AND r.status = 'ready'
         AND f.status = 'ready' AND f.metrics_json IS NOT NULL
       ORDER BY r.day_number ASC, r.created_at DESC`,
    ).bind(user.id, plan.id).all<ProgressRow>(),
    bindings.DB.prepare(
      `SELECT COUNT(*) AS count
       FROM recordings WHERE user_id = ? AND plan_id = ? AND status = 'ready'`,
    ).bind(user.id, plan.id).first<{ count: number }>(),
  ]);

  const points = buildPoints(recordingRows.results);
  const first = points[0] ?? null;
  const last = points.at(-1) ?? null;
  const latest = first && last && first.day_number !== last.day_number ? last : null;
  return {
    plan: { language: plan.language, start_date: plan.start_date },
    ready_recordings: readyRecordingRow?.count ?? 0,
    days: dayRows.results.map(({ day_number, title, completed_local_date }) => ({
      day_number,
      title,
      completed: completed_local_date !== null,
    })),
    points,
    first,
    latest,
    comparison: first && latest ? compareMetrics(first, latest) : null,
  };
}

export type ProgressData = Awaited<ReturnType<typeof loadProgress>>;
