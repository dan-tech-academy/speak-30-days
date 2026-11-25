import { generatePlan } from "@/lib/claude";
import { requestPlanSchema } from "@/lib/schemas";
import { reconcileWorkflowVersion } from "@/lib/media-workflow";
import { anthropicKey, appEnv, getUserFromRequest, json, reserveAiCall } from "@/lib/server";
import { dateInTimezone, weekTheme } from "@/lib/progress";
import { isPro, proSource, proUntil } from "@/lib/entitlements";

type RecordingRow = {
  id: string;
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
};

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const bindings = appEnv();
  const mediaAvailable = Boolean(bindings.MEDIA_WORKFLOW);
  const plan = await bindings.DB.prepare("SELECT * FROM plans WHERE user_id = ? AND status = 'active'")
    .bind(user.id).first<{ id: string; language: string; start_date: string }>();
  const userWithReminders = {
    ...user,
    reminder_enabled: Boolean(user.reminder_enabled),
    is_pro: isPro(user),
    pro_until: proUntil(user),
    pro_source: proSource(user),
  };
  if (!plan) return json({
    plan: null,
    days: [],
    recordings: [],
    user: userWithReminders,
    media_available: mediaAvailable,
  });
  const days = await bindings.DB.prepare(
    `SELECT d.day_number, d.week_theme, d.title, d.goal, d.completed_at,
      d.completed_local_date,
      (SELECT COUNT(*) FROM recordings r WHERE r.plan_id = d.plan_id
        AND r.day_number = d.day_number AND r.status = 'ready') AS takes
     FROM plan_days d WHERE d.plan_id = ? ORDER BY d.day_number`,
  ).bind(plan.id).all();
  const recordings = await bindings.DB.prepare(
    `SELECT r.id, r.day_number, r.kind, r.mime_type, r.size_bytes, r.duration_ms, r.created_at,
      v.id AS cleaned_id, v.status AS cleaned_status, v.size_bytes AS cleaned_size_bytes,
      v.updated_at AS cleaned_updated_at
     FROM recordings r LEFT JOIN recording_versions v ON v.recording_id = r.id AND v.kind = 'cleaned'
     WHERE r.user_id = ? AND r.plan_id = ? AND r.status = 'ready'
     ORDER BY r.day_number, r.created_at DESC`,
  ).bind(user.id, plan.id).all<RecordingRow>();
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
    plan,
    days: days.results,
    recordings: reconciledRecordings.map((recording) => ({
      ...recording,
      media_available: mediaAvailable,
      cleaned: recording.cleaned_status ? {
        status: recording.cleaned_status,
        size_bytes: recording.cleaned_size_bytes,
      } : null,
    })),
    media_available: mediaAvailable,
    user: userWithReminders,
  });
}

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null) as { language?: unknown; timezone?: unknown } | null;
  const bindings = appEnv();
  const personaRow = await bindings.DB.prepare("SELECT profile_json FROM personas WHERE user_id = ?")
    .bind(user.id).first<{ profile_json: string }>();
  if (!personaRow) return json({ error: "persona_required" }, 400);
  const language = (typeof body?.language === "string" ? body.language.trim() : "")
    || JSON.parse(personaRow.profile_json).detected_language || "vi";
  if (language.length < 2 || language.length > 35) return json({ error: "invalid_language" }, 400);
  const timezone = typeof body?.timezone === "string" && body.timezone.trim() ? body.timezone.trim() : user.timezone;
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch {
    return json({ error: "invalid_timezone" }, 400);
  }
  if (!anthropicKey()) return json({ error: "ai_unavailable" }, 503);
  if (!(await reserveAiCall(user))) return json({ error: "ai_rate_limited" }, 429);
  let outline;
  try {
    outline = await generatePlan(JSON.parse(personaRow.profile_json), language);
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("Plan generation failed", error);
    return json({ error: "ai_request_failed" }, 502);
  }
  const validation = requestPlanSchema.safeParse({ language, timezone, days: outline.days });
  if (!validation.success) return json({ error: "invalid_plan" }, 502);

  const now = Date.now();
  const startDate = dateInTimezone(new Date(), validation.data.timezone);
  const planId = crypto.randomUUID();
  await bindings.DB.batch([
    bindings.DB.prepare("UPDATE plans SET status = 'archived' WHERE user_id = ? AND status = 'active'").bind(user.id),
    bindings.DB.prepare("UPDATE users SET timezone = ? WHERE id = ?").bind(validation.data.timezone, user.id),
    bindings.DB.prepare("INSERT INTO plans(id, user_id, language, start_date, status, created_at) VALUES(?, ?, ?, ?, 'active', ?)")
      .bind(planId, user.id, validation.data.language, startDate, now),
    ...outline.days.map((day) => bindings.DB.prepare(
      "INSERT INTO plan_days(plan_id, day_number, week_theme, title, goal) VALUES(?, ?, ?, ?, ?)",
    ).bind(planId, day.day_number, weekTheme(day.day_number), day.title, day.goal)),
  ]);
  return json({ plan_id: planId, start_date: startDate, language: validation.data.language }, 201);
}
