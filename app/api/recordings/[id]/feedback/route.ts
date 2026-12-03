import { generateFeedback } from "@/lib/claude";
import {
  annotateTranscript, computeMetrics, pairMomentLabels, timelineMarks, wordsFromWhisper,
  type SpeechMetrics, type WhisperResult, type Word,
} from "@/lib/speech-metrics";
import { DISFLUENT_TRANSCRIBE_HINT } from "@/lib/prompts";
import { Buffer } from "node:buffer";
import { feedbackAccess } from "@/lib/billing/ai-access";
import { settleInterruptedAttempt } from "@/lib/feedback-attempts";
import { isPro } from "@/lib/entitlements";
import {
  anthropicKey, appEnv, freeAiUsage, getUserFromRequest, json, keepCoachingBound, releaseUnusedCoaching, reserveAiCall, reserveCoaching,
  type AppUser,
} from "@/lib/server";

const INTERRUPT_AFTER_MS = 3 * 60 * 1000;
const MAX_ORIGINAL_BYTES = 20 * 1024 * 1024;
type RouteContext = { params: Promise<{ id: string }> };
type FeedbackRow = {
  status: "processing" | "ready" | "failed";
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
  take_seconds: number;
  title: string;
  goal: string;
  script: string;
};
function parseJson<T>(value: string | null): T | null {
  if (!value) return null;
  try { return JSON.parse(value) as T; } catch { return null; }
}

function dto(row: FeedbackRow | null) {
  if (!row) return { status: null };
  const transcript = parseJson<{ text?: string; words?: Word[] }>(row.transcript_json);
  return {
    status: row.status,
    metrics: parseJson<SpeechMetrics>(row.metrics_json),
    feedback: parseJson(row.feedback_json),
    transcript_text: transcript?.text ?? null,
    error: row.error,
    updated_at: row.updated_at,
  };
}

async function readFeedback(recordingId: string, userId: string) {
  const db = appEnv().DB;
  const select = () => db.prepare(
    "SELECT status, transcript_json, metrics_json, feedback_json, error, updated_at FROM recording_feedback WHERE recording_id = ? AND user_id = ?",
  ).bind(recordingId, userId).first<FeedbackRow>();
  const row = await select();
  if (row?.status === "processing" && row.updated_at < Date.now() - INTERRUPT_AFTER_MS) {
    await settleInterruptedAttempt(db, recordingId, userId, row.updated_at);
    return select();
  }
  return row ?? null;
}

// A failure is written only while the row still carries this attempt's start time, so an attempt that fails
// late never wipes results that a newer attempt saved meanwhile.
async function saveFailure(recordingId: string, userId: string, error: string, attemptStartedAt: number, transcriptJson: string | null) {
  const now = Date.now();
  await appEnv().DB.prepare(
    `UPDATE recording_feedback SET status = 'failed', transcript_json = ?, metrics_json = NULL,
       feedback_json = NULL, error = ?, updated_at = ? WHERE recording_id = ? AND user_id = ? AND updated_at = ?`,
  ).bind(transcriptJson, error, now, recordingId, userId, attemptStartedAt).run();
  return readFeedback(recordingId, userId);
}

async function failureResponse(
  recordingId: string,
  userId: string,
  error: string,
  previous: FeedbackRow | null,
  attemptStartedAt: number,
  transcriptJson: string | null = null,
) {
  if (previous?.status === "ready") {
    await appEnv().DB.prepare(
      "UPDATE recording_feedback SET status = 'ready', error = ?, updated_at = ? WHERE recording_id = ? AND user_id = ? AND updated_at = ?",
    ).bind(previous.error, Date.now(), recordingId, userId, attemptStartedAt).run();
    return json({ ...dto(await readFeedback(recordingId, userId)), regenerate_error: error });
  }
  return json(dto(await saveFailure(recordingId, userId, error, attemptStartedAt, transcriptJson)));
}

async function getRecording(id: string, user: AppUser) {
  return appEnv().DB.prepare(
    `SELECT r.id, r.day_number, r.status, r.r2_key, r.mime_type, r.size_bytes, r.duration_ms,
      r.analysis_r2_key, r.analysis_size_bytes, p.language, p.take_seconds, d.title, d.goal,
      COALESCE(r.script, d.script) AS script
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
  return json(dto(await readFeedback(id, user.id)));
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
  const pro = isPro(user);
  const access = feedbackAccess({
    isPro: pro,
    freeAiUsed: pro ? 0 : await freeAiUsage(user.id, id),
    recordingCoached: Boolean(existing?.feedback_json),
    regenerate,
  });
  if (access === "pro_required") return json({ error: "pro_required" }, 402);
  const previous = existing;

  const bindings = appEnv();
  if (!bindings.AI) return json({ error: "ai_unavailable" }, 503);
  // A take too large to transcribe fails the same way on every try, before any AI work, so "Try again"
  // on it spends none of the day's AI calls, which the day scripts share.
  const tooLarge = !recording.analysis_r2_key && recording.size_bytes > MAX_ORIGINAL_BYTES;
  if (!tooLarge && !(await reserveAiCall(user))) return json({ error: "ai_rate_limited" }, 429);
  // Bind the analysis to this recording before any AI work: parallel requests cannot analyse extra
  // recordings, and an interrupted analysis stays retryable on the same recording.
  const reservation = await reserveCoaching(user, id);
  if (!reservation.allowed) return json({ error: "pro_required" }, 402);
  // The attempt's start time is the row's `updated_at` while it runs: it tells this attempt from a newer one.
  const startedAt = Date.now();
  const failWithoutOutput = async (error: string, transcriptJson: string | null = null) => {
    // Nothing was produced, so the analysis goes back unless the recording already has results; this also
    // covers retries of an interrupted analysis, whose binding an earlier attempt created.
    await releaseUnusedCoaching(user, id, startedAt);
    return failureResponse(id, user.id, error, previous, startedAt, transcriptJson);
  };
  // Feedback is always written in English; the column is kept but no longer read.
  await bindings.DB.prepare(
    `INSERT INTO recording_feedback(recording_id, user_id, status, ui_locale, created_at, updated_at)
     VALUES(?, ?, 'processing', 'en', ?, ?)
     ON CONFLICT(recording_id) DO UPDATE SET status = 'processing', updated_at = excluded.updated_at`,
  ).bind(id, user.id, startedAt, startedAt).run();

  const sourceKey = recording.analysis_r2_key || recording.r2_key;
  if (tooLarge) return failWithoutOutput("feedback_source_too_large");
  let buffer: ArrayBuffer;
  try {
    const source = await bindings.RECORDINGS.get(sourceKey);
    if (!source) return failWithoutOutput("transcribe_failed");
    buffer = await source.arrayBuffer();
  } catch (error) {
    console.error("Feedback source read failed", error);
    return failWithoutOutput("transcribe_failed");
  }
  if (buffer.byteLength > MAX_ORIGINAL_BYTES) return failWithoutOutput("feedback_source_too_large");
  const planLanguage = recording.language.toLowerCase().split(/[-_]/)[0];
  const whisperInput: Record<string, unknown> = {
    audio: Buffer.from(buffer).toString("base64"),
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
    return failWithoutOutput("transcribe_failed");
  }
  const transcript = annotateTranscript(words);
  const transcriptJson = JSON.stringify({ text: transcript, words });
  if (words.length < 5) return failWithoutOutput("no_speech", transcriptJson);

  const metrics = computeMetrics({
    words,
    script: recording.script,
    language: recording.language,
    durationMs: recording.duration_ms ?? words.at(-1)!.end_ms,
    takeSeconds: recording.take_seconds,
  });
  // A coaching failure keeps the binding: the metrics were produced and the user retries on this recording.
  let feedback = null;
  let feedbackError: string | null = null;
  if (anthropicKey()) {
    try {
      const coach = await generateFeedback({
        day: { day_number: recording.day_number, title: recording.title, goal: recording.goal },
        takeSeconds: recording.take_seconds,
        script: recording.script,
        transcript,
        words,
        metrics,
      }, user.id);
      // Each label is stored with the filler or pause it describes, for the marked timeline.
      feedback = { ...coach, moments: pairMomentLabels(timelineMarks(metrics, words), coach.moments) };
    } catch (error) {
      console.error("Speaking feedback generation failed", error);
      feedbackError = "coach_unavailable";
    }
  } else {
    feedbackError = "coach_unavailable";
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
    feedback || keepPreviousFeedback ? null : feedbackError ?? "coach_unavailable",
    Date.now(),
    id,
    user.id,
  ).run();
  // Binds only results that were saved: a take deleted while this attempt ran has nowhere to keep them.
  await keepCoachingBound(user, id);
  const result = dto(await readFeedback(id, user.id));
  return json(keepPreviousFeedback ? { ...result, regenerate_error: "coach_unavailable" } : result);
}
