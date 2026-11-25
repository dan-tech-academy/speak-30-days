import { activePlan, appEnv, getUserFromRequest, json } from "@/lib/server";
import { buildPoints, compareMetrics, type ProgressRow } from "@/lib/progress-summary";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);

  const plan = await activePlan(user.id);
  if (!plan) return json({ plan: null });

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

  return json({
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
  });
}
