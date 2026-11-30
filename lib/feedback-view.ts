import {
  fallbackMomentLabel, parseStoredMetrics, timelineMarks, transcriptPieces,
  type MomentLabel, type TimelineMark, type TranscriptPiece, type Word,
} from "./speech-metrics";
import { fillersPerMinute } from "./progress-summary";
import { paceVerdict, type PaceVerdict } from "./pace";

export type Improvement = { title: string; detail: string; drill: string };

/** The coach's text for a take, read back from `recording_feedback.feedback_json`. */
export type StoredCoach = {
  summary: string;
  next_focus: string;
  improvements: Improvement[];
  moments: MomentLabel[];
};

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function parseStoredFeedback(json: string | null): StoredCoach | null {
  if (!json) return null;
  let raw: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    raw = parsed as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!isText(raw.summary) || !isText(raw.next_focus)) return null;
  const improvements = Array.isArray(raw.improvements)
    ? raw.improvements.flatMap((item: unknown) => {
      const entry = item as Partial<Improvement> | null;
      return entry && isText(entry.title) && isText(entry.detail) && isText(entry.drill)
        ? [{ title: entry.title, detail: entry.detail, drill: entry.drill }]
        : [];
    })
    : [];
  const moments = Array.isArray(raw.moments)
    ? raw.moments.flatMap((item: unknown) => {
      const entry = item as Partial<MomentLabel> | null;
      return entry && (entry.kind === "filler" || entry.kind === "pause") && typeof entry.at_ms === "number" && isText(entry.label)
        ? [{ kind: entry.kind, at_ms: entry.at_ms, label: entry.label }]
        : [];
    })
    : [];
  return { summary: raw.summary, next_focus: raw.next_focus, improvements, moments };
}

/** The coach's note for the next take, or null when the take has none. */
export function coachNote(feedbackJson: string | null): string | null {
  return parseStoredFeedback(feedbackJson)?.next_focus ?? null;
}

function parseWords(json: string | null): Word[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json) as { words?: unknown } | null;
    if (!parsed || !Array.isArray(parsed.words)) return [];
    return parsed.words.flatMap((item: unknown) => {
      const word = item as Partial<Word> | null;
      return word && typeof word.text === "string" && typeof word.start_ms === "number" && typeof word.end_ms === "number"
        ? [{ text: word.text, start_ms: word.start_ms, end_ms: word.end_ms }]
        : [];
    });
  } catch {
    return [];
  }
}

/** A filler or long pause with the label the moments list shows for it. */
export type LabelledMark = TimelineMark & { label: string };

/** The four numbers under "Your Stats". */
export type FeedbackStats = {
  rate: number;
  rate_unit: "wpm" | "cpm";
  target_rate: number;
  pace: PaceVerdict;
  fillers: number;
  fillers_per_minute: number;
  long_pauses: number;
  longest_pause_ms: number;
  /** Percent of the script that was said. */
  on_script: number;
};

export type ReadyFeedback = {
  status: "ready";
  /** The coach's text; null when the measurements are in but the coach could not write. */
  coach: { summary: string; tip: string; improvements: Improvement[] } | null;
  /** Why the coach's text is missing ("coach_unavailable"), else null. */
  error: string | null;
  /** Length the timeline spans. */
  duration_ms: number;
  /** Fillers and long pauses in time order, each with its moment label. */
  marks: LabelledMark[];
  stats: FeedbackStats;
  transcript: TranscriptPiece[];
};

export type TakeFeedback =
  | { status: "none" }
  | { status: "processing" }
  | { status: "failed"; error: string | null }
  | ReadyFeedback;

export type FeedbackRecord = {
  status: "processing" | "ready" | "failed";
  metrics_json: string | null;
  feedback_json: string | null;
  transcript_json: string | null;
  error: string | null;
};

/** What the Feedback step shows for a take, from its stored analysis (null when it has none). */
export function takeFeedback(record: FeedbackRecord | null, takeDurationMs: number | null): TakeFeedback {
  if (!record) return { status: "none" };
  if (record.status === "processing") return { status: "processing" };
  const metrics = parseStoredMetrics(record.metrics_json);
  if (record.status === "failed" || !metrics) return { status: "failed", error: record.error };
  const words = parseWords(record.transcript_json);
  const coach = parseStoredFeedback(record.feedback_json);
  const labelOf = (mark: TimelineMark) => coach?.moments.find((moment) => moment.kind === mark.kind && moment.at_ms === mark.start_ms)?.label
    ?? fallbackMomentLabel(mark);
  return {
    status: "ready",
    coach: coach ? { summary: coach.summary, tip: coach.next_focus, improvements: coach.improvements } : null,
    error: coach ? null : record.error,
    duration_ms: metrics.duration_ms ?? takeDurationMs ?? words.at(-1)?.end_ms ?? 0,
    marks: timelineMarks(metrics, words).map((mark) => ({ ...mark, label: labelOf(mark) })),
    stats: {
      rate: metrics.rate,
      rate_unit: metrics.rate_unit,
      target_rate: metrics.target_rate,
      pace: paceVerdict(metrics.rate, metrics.target_rate),
      fillers: metrics.filler_count,
      fillers_per_minute: fillersPerMinute(metrics.filler_count, metrics.speaking_ms, metrics.duration_ms ?? takeDurationMs),
      long_pauses: metrics.long_pauses,
      longest_pause_ms: metrics.longest_pause_ms,
      on_script: Math.round(metrics.script_coverage * 100),
    },
    transcript: transcriptPieces(words, metrics.fillers),
  };
}
