import { generateFeedback } from "@/lib/claude";
import { annotateTranscript, computeMetrics, wordsFromWhisper, type SpeechMetrics, type WhisperResult, type Word } from "@/lib/speech-metrics";
import { DISFLUENT_TRANSCRIBE_HINT } from "@/lib/prompts";
import { anthropicKey, appEnv, getUserFromRequest, json, reserveAiCall, reserveCoaching, type AppUser } from "@/lib/server";

const INTERRUPT_AFTER_MS = 3 * 60 * 1000;
const MAX_ORIGINAL_BYTES = 20 * 1024 * 1024;
type RouteContext = { params: Promise<{ id: string }> };
type FeedbackRow = {
  status: "processing" | "ready" | "failed";
  ui_locale: string;
  transcript_json: string | null;
  metrics_json: string | null;
  feedback_json: string | null;
  error: string | null;
  updated_at: number;
};
type FeedbackRecording = {
  id: string;
  day_number: number;
  status: string;
  r2_key: string;
  mime_type: string;
  size_bytes: number;
  duration_ms: number | null;
  analysis_r2_key: string | null;
  analysis_size_bytes: number;
  language: string;
  title: string;
  goal: string;
  script: string;
};
const COACHING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function parseJson<T>(value: string | null): T | null {
  if (!value) return null;
  try { return JSON.parse(value) as T; } catch { return null; }
}

function dto(row: FeedbackRow | null, nextSlotAt?: number | null) {
  if (!row) return { status: null };
  const transcript = parseJson<{ text?: string; words?: Word[] }>(row.transcript_json);
  return {
    status: row.status,
    metrics: parseJson<SpeechMetrics>(row.metrics_json),
    feedback: parseJson(row.feedback_json),
    transcript_text: transcript?.text ?? null,
    error: row.error,
    ...(row.error === "coaching_limit" ? { next_slot_at: nextSlotAt ?? null } : {}),
    updated_at: row.updated_at,
  };
}

async function nextCoachingSlot(userId: string, now = Date.now()): Promise<number | null> {
  const oldest = await appEnv().DB.prepare(
    `SELECT created_at FROM coaching_usage
     WHERE user_id = ? AND created_at > ? ORDER BY created_at ASC LIMIT 1`,
  ).bind(userId, now - COACHING_WINDOW_MS).first<{ created_at: number }>();
  return oldest ? oldest.created_at + COACHING_WINDOW_MS : null;
}

async function readFeedback(recordingId: string, userId: string) {
  const db = appEnv().DB;
  let row = await db.prepare(
    "SELECT status, ui_locale, transcript_json, metrics_json, feedback_json, error, updated_at FROM recording_feedback WHERE recording_id = ? AND user_id = ?",
  ).bind(recordingId, userId).first<FeedbackRow>();
  if (row?.status === "processing" && row.updated_at < Date.now() - INTERRUPT_AFTER_MS) {
    const updatedAt = Date.now();
    await db.prepare(
      "UPDATE recording_feedback SET status = 'failed', error = 'feedback_interrupted', updated_at = ? WHERE recording_id = ? AND user_id = ? AND status = 'processing' AND updated_at = ?",
    ).bind(updatedAt, recordingId, userId, row.updated_at).run();
    row = { ...row, status: "failed", error: "feedback_interrupted", updated_at: updatedAt };
  }
  return row ?? null;
}

async function saveFailure(recordingId: string, userId: string, error: string, transcriptJson: string | null = null) {
  const now = Date.now();
  await appEnv().DB.prepare(
    `UPDATE recording_feedback SET status = 'failed', transcript_json = ?, metrics_json = NULL,
       feedback_json = NULL, error = ?, updated_at = ? WHERE recording_id = ? AND user_id = ?`,
  ).bind(transcriptJson, error, now, recordingId, userId).run();
  return readFeedback(recordingId, userId);
}

async function failureResponse(
  recordingId: string,
  userId: string,
  error: string,
  previous: FeedbackRow | null,
  transcriptJson: string | null = null,
) {
  if (previous?.status === "ready") {
    await appEnv().DB.prepare(
      "UPDATE recording_feedback SET status = 'ready', error = ?, updated_at = ? WHERE recording_id = ? AND user_id = ?",
    ).bind(previous.error, Date.now(), recordingId, userId).run();
    return json({ ...dto(await readFeedback(recordingId, userId)), regenerate_error: error });
  }
  return json(dto(await saveFailure(recordingId, userId, error, transcriptJson)));
}

async function getRecording(id: string, user: AppUser) {
  return appEnv().DB.prepare(
    `SELECT r.id, r.day_number, r.status, r.r2_key, r.mime_type, r.size_bytes, r.duration_ms,
      r.analysis_r2_key, r.analysis_size_bytes, p.language, d.title, d.goal, d.script
     FROM recordings r
     JOIN plans p ON p.id = r.plan_id
     JOIN plan_days d ON d.plan_id = r.plan_id AND d.day_number = r.day_number
     WHERE r.id = ? AND r.user_id = ?`,
  ).bind(id, user.id).first<FeedbackRecording>();
}

export async function GET(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const recording = await getRecording(id, user);
  if (!recording) return json({ error: "recording_not_found" }, 404);
  const row = await readFeedback(id, user.id);
  return json(dto(row, row?.error === "coaching_limit" ? await nextCoachingSlot(user.id) : null));
}

export async function POST(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const recording = await getRecording(id, user);
  if (!recording) return json({ error: "recording_not_found" }, 404);
  if (recording.status !== "ready") return json({ error: "recording_not_ready" }, 409);

  const regenerate = new URL(request.url).searchParams.get("regenerate") === "1";
  const existing = await readFeedback(id, user.id);
  if (existing?.status === "ready" && !regenerate) return json(dto(existing));
  if (existing?.status === "processing") return json({ error: "feedback_in_progress" }, 409);
  const previous = existing;

  const bindings = appEnv();
  if (!bindings.AI) return json({ error: "ai_unavailable" }, 503);
  if (!(await reserveAiCall(user))) return json({ error: "ai_rate_limited" }, 429);
  const now = Date.now();
  await bindings.DB.prepare(
    `INSERT INTO recording_feedback(recording_id, user_id, status, ui_locale, created_at, updated_at)
     VALUES(?, ?, 'processing', ?, ?, ?)
     ON CONFLICT(recording_id) DO UPDATE SET status = 'processing', ui_locale = excluded.ui_locale,
       updated_at = excluded.updated_at`,
  ).bind(id, user.id, user.ui_locale, now, now).run();

  const sourceKey = recording.analysis_r2_key || recording.r2_key;
  if (!recording.analysis_r2_key && recording.size_bytes > MAX_ORIGINAL_BYTES) {
    return failureResponse(id, user.id, "feedback_source_too_large", previous);
  }
  let buffer: ArrayBuffer;
  try {
    const source = await bindings.RECORDINGS.get(sourceKey);
    if (!source) return failureResponse(id, user.id, "transcribe_failed", previous);
    buffer = await source.arrayBuffer();
  } catch (error) {
    console.error("Feedback source read failed", error);
    return failureResponse(id, user.id, "transcribe_failed", previous);
  }
  if (buffer.byteLength > MAX_ORIGINAL_BYTES) {
    return failureResponse(id, user.id, "feedback_source_too_large", previous);
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 32_768) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 32_768));
  }
  const planLanguage = recording.language.toLowerCase().split(/[-_]/)[0];
  const whisperInput: Record<string, unknown> = {
    audio: btoa(binary),
    vad_filter: false,
    ...(planLanguage.length >= 2 && planLanguage.length <= 3 && /^[a-z]+$/.test(planLanguage) ? { language: planLanguage } : {}),
    ...(planLanguage === "vi" || planLanguage === "en" ? { initial_prompt: DISFLUENT_TRANSCRIBE_HINT[planLanguage] } : {}),
  };
  let words: Word[];
  try {
    const result = await bindings.AI.run("@cf/openai/whisper-large-v3-turbo", whisperInput) as WhisperResult;
    words = wordsFromWhisper(result);
  } catch (error) {
    console.error("Feedback transcription failed", error);
    return failureResponse(id, user.id, "transcribe_failed", previous);
  }
  const transcript = annotateTranscript(words);
  const transcriptJson = JSON.stringify({ text: transcript, words });
  if (words.length < 5) {
    return failureResponse(id, user.id, "no_speech", previous, transcriptJson);
  }

  const metrics = computeMetrics({
    words,
    script: recording.script,
    language: recording.language,
    durationMs: recording.duration_ms ?? words.at(-1)!.end_ms,
  });
  let coachingUsageId: number | null = null;
  if (anthropicKey()) {
    const coaching = await reserveCoaching(user);
    if (!coaching.allowed) {
      await bindings.DB.prepare(
        `UPDATE recording_feedback SET status = 'ready', transcript_json = ?, metrics_json = ?,
           feedback_json = ?, error = 'coaching_limit', updated_at = ?
         WHERE recording_id = ? AND user_id = ?`,
      ).bind(transcriptJson, JSON.stringify(metrics), previous?.feedback_json ?? null, Date.now(), id, user.id).run();
      return json(dto(await readFeedback(id, user.id), coaching.nextSlotAt));
    }
    coachingUsageId = coaching.usageId;
  }
  let feedback = null;
  let feedbackError: string | null = anthropicKey() ? null : "coach_unavailable";
  if (anthropicKey()) {
    try {
      feedback = await generateFeedback({
        language: user.ui_locale === "vi" ? "Vietnamese" : "English",
        day: { day_number: recording.day_number, title: recording.title, goal: recording.goal },
        script: recording.script,
        transcript,
        words,
        metrics,
      });
    } catch (error) {
      console.error("Speaking feedback generation failed", error);
      feedbackError = "coach_unavailable";
    }
  } else {
    feedbackError = "coach_unavailable";
  }
  if (!feedback) feedbackError = feedbackError ?? "coach_unavailable";
  if (coachingUsageId !== null && (feedbackError !== null || !feedback)) {
    await bindings.DB.prepare(
      "DELETE FROM coaching_usage WHERE id = ? AND user_id = ?",
    ).bind(coachingUsageId, user.id).run();
  }
  const previousFeedback = previous?.feedback_json ?? null;
  const keepPreviousFeedback = !feedback && previousFeedback !== null;
  await bindings.DB.prepare(
    `UPDATE recording_feedback SET status = 'ready', transcript_json = ?, metrics_json = ?,
       feedback_json = ?, error = ?, updated_at = ? WHERE recording_id = ? AND user_id = ?`,
  ).bind(
    transcriptJson,
    JSON.stringify(metrics),
    feedback ? JSON.stringify(feedback) : previousFeedback,
    feedback || keepPreviousFeedback ? null : feedbackError,
    Date.now(),
    id,
    user.id,
  ).run();
  const result = dto(await readFeedback(id, user.id));
  return json(keepPreviousFeedback ? { ...result, regenerate_error: "coach_unavailable" } : result);
}
