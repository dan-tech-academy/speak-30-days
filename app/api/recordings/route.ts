import { recordingCreateSchema, isWithinStorageQuota } from "@/lib/schemas";
import { reconcileWorkflowVersion } from "@/lib/media-workflow";
import { activePlan, appEnv, dayIsAvailable, getUserFromRequest, json } from "@/lib/server";

type RecordingRow = {
  id: string;
  plan_id: string;
  day_number: number;
  kind: "audio" | "video";
  mime_type: string;
  size_bytes: number;
  duration_ms: number | null;
  created_at: number;
  cleaned_id: string | null;
  cleaned_status: string | null;
  cleaned_size_bytes: number | null;
  cleaned_updated_at: number | null;
  feedback_status: "processing" | "ready" | "failed" | null;
  feedback_metrics_json: string | null;
  day_title: string | null;
  plan_language: string;
  plan_status: string;
};

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const bindings = appEnv();
  const mediaAvailable = Boolean(bindings.MEDIA_WORKFLOW);
  const recordings = await bindings.DB.prepare(
    `SELECT r.id, r.plan_id, r.day_number, r.kind, r.mime_type, r.size_bytes, r.duration_ms, r.created_at,
      v.id AS cleaned_id, v.status AS cleaned_status, v.size_bytes AS cleaned_size_bytes,
      v.updated_at AS cleaned_updated_at,
      f.status AS feedback_status, f.metrics_json AS feedback_metrics_json,
      d.title AS day_title, p.language AS plan_language, p.status AS plan_status
     FROM recordings r
     JOIN plans p ON p.id = r.plan_id
     LEFT JOIN plan_days d ON d.plan_id = r.plan_id AND d.day_number = r.day_number
     LEFT JOIN recording_versions v ON v.recording_id = r.id AND v.kind = 'cleaned'
     LEFT JOIN recording_feedback f ON f.recording_id = r.id
     WHERE r.user_id = ? AND r.status = 'ready'
     ORDER BY r.created_at DESC`,
  ).bind(user.id).all<RecordingRow>();
  const reconciledRecordings = await Promise.all(recordings.results.map(async (recording) => {
    if (!recording.cleaned_id || typeof recording.cleaned_updated_at !== "number"
      || (recording.cleaned_status !== "queued" && recording.cleaned_status !== "processing")) {
      return recording;
    }
    const version = await reconcileWorkflowVersion({
      id: recording.cleaned_id,
      status: recording.cleaned_status,
      updated_at: recording.cleaned_updated_at,
    }, user.id);
    return { ...recording, cleaned_status: version.status };
  }));
  return json({
    recordings: reconciledRecordings.map((recording) => ({
      ...recording,
      media_available: mediaAvailable,
      feedback: recording.feedback_status ? (() => {
        let metrics: { rate?: number; rate_unit?: "wpm" | "cpm"; filler_count?: number; script_coverage?: number } = {};
        try { metrics = JSON.parse(recording.feedback_metrics_json || "{}"); } catch { /* omit malformed metrics */ }
        return {
          status: recording.feedback_status,
          rate: metrics.rate ?? null,
          rate_unit: metrics.rate_unit ?? null,
          filler_count: metrics.filler_count ?? null,
          script_coverage: metrics.script_coverage ?? null,
        };
      })() : null,
      cleaned: recording.cleaned_status ? {
        status: recording.cleaned_status,
        size_bytes: recording.cleaned_size_bytes,
      } : null,
    })),
    media_available: mediaAvailable,
    user,
  });
}

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null);
  const parsed = recordingCreateSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid_recording" }, 400);
  const plan = await activePlan(user.id);
  if (!plan) return json({ error: "plan_required" }, 404);
  if (!(await dayIsAvailable(user, plan.id, parsed.data.day_number))) return json({ error: "day_locked" }, 403);
  if (!isWithinStorageQuota(user.storage_used_bytes, user.storage_quota_bytes, parsed.data.size_bytes)) {
    return json({ error: "quota_exceeded" }, 413);
  }
  const id = crypto.randomUUID();
  const extension = parsed.data.mime_type.split(";")[0].trim().split("/")[1].toLowerCase();
  const key = `u/${user.id}/${plan.id}/d${String(parsed.data.day_number).padStart(2, "0")}/${id}.${extension}`;
  await appEnv().DB.prepare(
    `INSERT INTO recordings(id, user_id, plan_id, day_number, kind, mime_type, r2_key, size_bytes, status, created_at)
     VALUES(?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
  ).bind(id, user.id, plan.id, parsed.data.day_number, parsed.data.kind, parsed.data.mime_type, key, parsed.data.size_bytes, Date.now()).run();
  return json({ id }, 201);
}
