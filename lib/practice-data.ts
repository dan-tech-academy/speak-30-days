// Loaders behind the one-journey API routes (/api/plan, /api/recordings, /api/progress). They act on the
// person's most recent running journey; the screens use lib/journeys.ts.
import { appEnv, currentJourney, type AppUser } from "./server";
import { reconcileWorkflowVersion } from "./media-workflow";
import { buildPoints, compareMetrics, type ProgressRow } from "./progress-summary";
import { apiRecording, type RecordingRow } from "./recording-api";

export type PlanRow = { id: string; name: string; language: string; start_date: string; days: number; take_seconds: number };

export type PlanDay = {
  day_number: number;
  week_number: number;
  week_title: string;
  title: string;
  goal: string;
  completed_at: number | null;
  completed_local_date: string | null;
  takes: number;
  has_script: boolean;
};

/** The person's most recent running journey. */
export async function getActivePlan(userId: string): Promise<PlanRow | null> {
  const journey = await currentJourney(userId);
  return journey
    ? { id: journey.id, name: journey.name, language: journey.language, start_date: journey.start_date, days: journey.days, take_seconds: journey.take_seconds }
    : null;
}

export async function listPlanDays(planId: string, userId: string): Promise<PlanDay[]> {
  const rows = await appEnv().DB.prepare(
    `SELECT d.day_number, d.week_number, d.week_title, d.title, d.goal, d.completed_at, d.completed_local_date,
       d.script IS NOT NULL AS has_script,
       (SELECT COUNT(*) FROM recordings r WHERE r.user_id = ? AND r.plan_id = d.plan_id
         AND r.day_number = d.day_number AND r.status = 'ready') AS takes
     FROM plan_days d WHERE d.plan_id = ? ORDER BY d.day_number`,
  ).bind(userId, planId).all<Omit<PlanDay, "has_script"> & { has_script: number }>();
  return rows.results.map((row) => ({ ...row, has_script: Boolean(row.has_script) }));
}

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

/** Settles clean-up versions still marked queued or processing against their media workflow. */
async function reconcileCleaned(rows: RecordingRow[], userId: string): Promise<RecordingRow[]> {
  return Promise.all(rows.map(async (row) => {
    if (!row.cleaned_id || typeof row.cleaned_updated_at !== "number"
      || (row.cleaned_status !== "queued" && row.cleaned_status !== "processing")) {
      return row;
    }
    const version = await reconcileWorkflowVersion({
      id: row.cleaned_id,
      status: row.cleaned_status,
      updated_at: row.cleaned_updated_at,
    }, userId);
    return { ...row, cleaned_status: version.status };
  }));
}

/**
 * Ready recordings of every journey, or of one, newest first, in the response shape of the recordings and
 * plan APIs (see `apiRecording`).
 */
export async function listApiRecordings(user: AppUser, planId: string | null = null) {
  const rows = await appEnv().DB.prepare(
    `${RECORDING_SELECT} WHERE r.user_id = ? AND r.status = 'ready' AND (? IS NULL OR r.plan_id = ?)
     ORDER BY r.created_at DESC`,
  ).bind(user.id, planId, planId).all<RecordingRow>();
  const mediaAvailable = Boolean(appEnv().MEDIA_WORKFLOW);
  return (await reconcileCleaned(rows.results, user.id)).map((row) => apiRecording(row, mediaAvailable));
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
