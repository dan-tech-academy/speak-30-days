import { fillersFor, normalizeFiller } from "./fillers";
import { SCRIPT_SECONDS, countSpokenUnits, speakingRate, usesCharacterUnits } from "./speaking-rate";

export type Word = { text: string; start_ms: number; end_ms: number };
export type WhisperResult = {
  segments?: { words?: { word?: string; text?: string; start?: number; end?: number }[] }[];
};
/** A silence between two words: where it starts (the end of the word before) and how long it lasts. */
export type Pause = { start_ms: number; duration_ms: number };
export type Filler = { text: string; start_ms: number };
export type SpeechMetrics = {
  duration_ms: number;
  speaking_ms: number;
  rate: number;
  rate_unit: "wpm" | "cpm";
  /** The rate that fits the whole script into the journey's take length. */
  target_rate: number;
  /** Comfortable presentation pace for the script language, same unit as rate. */
  natural_rate: { min: number; max: number };
  fillers: Filler[];
  filler_count: number;
  /** Every long pause, for the marked timeline. Analyses stored before pauses were kept lack it. */
  pauses: Pause[];
  long_pauses: number;
  longest_pause_ms: number;
  script_coverage: number;
  extra_words: string[];
  word_count: number;
};

/** A silence at least this long counts as a long pause. */
export const LONG_PAUSE_MS = 1500;

export function wordsFromWhisper(result: WhisperResult): Word[] {
  return (result.segments ?? []).flatMap((segment) => segment.words ?? [])
    .map((word) => ({
      text: word.word ?? word.text ?? "",
      start_ms: Math.round((word.start ?? 0) * 1000),
      end_ms: Math.round((word.end ?? 0) * 1000),
    }))
    .filter((word) => word.text.trim().length > 0);
}

export function isCharacterRate(language: string) {
  return usesCharacterUnits(language);
}

function unitsOf(text: string, characterRate: boolean) {
  const normalized = text.normalize("NFKC").replace(/[’‘ʼ]/g, "'").toLowerCase();
  return characterRate
    ? Array.from(normalized.match(/[\p{L}\p{N}]/gu)?.join("") ?? "")
    : normalized.match(/[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*/gu) ?? [];
}

function unitsWithOriginal(text: string, characterRate: boolean) {
  const normalized = text.normalize("NFKC").replace(/[’‘ʼ]/g, "'");
  const parts = characterRate
    ? Array.from(normalized).filter((character) => /[\p{L}\p{N}]/u.test(character))
    : normalized.match(/[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*/gu) ?? [];
  return parts.map((part) => ({ normalized: part.toLowerCase(), original: part }));
}

function lcsTranscriptIndexes(transcript: string[], script: string[]) {
  const rows = transcript.length + 1;
  const cols = script.length + 1;
  const table = Array.from({ length: rows }, () => new Uint16Array(cols));
  for (let i = transcript.length - 1; i >= 0; i -= 1) {
    for (let j = script.length - 1; j >= 0; j -= 1) {
      table[i][j] = transcript[i] === script[j]
        ? table[i + 1][j + 1] + 1
        : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const matched = new Set<number>();
  let i = 0;
  let j = 0;
  while (i < transcript.length && j < script.length) {
    if (transcript[i] === script[j]) {
      matched.add(i);
      i += 1;
      j += 1;
    } else if (table[i + 1][j] >= table[i][j + 1]) i += 1;
    else j += 1;
  }
  return { matched, length: table[0][0] };
}

/** Every silence between two words that lasts at least LONG_PAUSE_MS. */
export function longPauses(words: Word[]): Pause[] {
  return words.slice(1).flatMap((word, index) => {
    const duration = word.start_ms - words[index].end_ms;
    return duration >= LONG_PAUSE_MS ? [{ start_ms: words[index].end_ms, duration_ms: duration }] : [];
  });
}

export function computeMetrics({
  words, script, language, durationMs, takeSeconds = SCRIPT_SECONDS,
}: {
  words: Word[];
  script: string;
  language: string;
  durationMs: number;
  /** The journey's take length; the script is meant to fill it. */
  takeSeconds?: number;
}): SpeechMetrics {
  const characterRate = isCharacterRate(language);
  const scriptUnits = unitsOf(script, characterRate);
  const transcriptParts: Array<{ normalized: string; original: string }> = [];
  const transcriptWordPartIndexes = words.map((word) => {
    const partIndexes: number[] = [];
    for (const part of unitsWithOriginal(word.text, characterRate)) {
      partIndexes.push(transcriptParts.length);
      transcriptParts.push(part);
    }
    return partIndexes;
  });
  const transcriptUnits = transcriptParts.map((part) => part.normalized);
  // Letters and digits only for character scripts, so punctuation and Thai combining marks never inflate the rate.
  const rateScriptUnits = countSpokenUnits(script, language);
  const { matched, length } = lcsTranscriptIndexes(transcriptUnits, scriptUnits);
  const fillerSet = fillersFor(language);
  const fillers = words.flatMap((word, wordIndex) => {
    const normalized = normalizeFiller(word.text);
    const partIndexes = transcriptWordPartIndexes[wordIndex];
    const aligned = partIndexes.length > 0 && partIndexes.every((index) => matched.has(index));
    return fillerSet.has(normalized) && !aligned
      ? [{ text: word.text.trim(), start_ms: word.start_ms }]
      : [];
  });
  const gaps = words.slice(1).map((word, index) => Math.max(0, word.start_ms - words[index].end_ms));
  const pauses = longPauses(words);
  const speakingMs = words.length ? Math.max(0, words.at(-1)!.end_ms - words[0].start_ms) : 0;
  const rateUnits = characterRate
    ? words.reduce((total, word) => total + countSpokenUnits(word.text, language), 0)
    : transcriptUnits.length;
  const natural = speakingRate(language);
  return {
    duration_ms: durationMs,
    speaking_ms: speakingMs,
    rate: speakingMs ? Math.round(rateUnits * 60_000 / speakingMs) : 0,
    rate_unit: characterRate ? "cpm" : "wpm",
    target_rate: Math.round(rateScriptUnits / (takeSeconds / 60)),
    natural_rate: { min: natural.min, max: natural.max },
    fillers,
    filler_count: fillers.length,
    pauses,
    long_pauses: pauses.length,
    longest_pause_ms: Math.max(0, ...gaps),
    script_coverage: scriptUnits.length ? Math.round(length / scriptUnits.length * 100) / 100 : 0,
    extra_words: transcriptParts.flatMap((part, index) =>
      !matched.has(index) && !fillerSet.has(normalizeFiller(part.original)) ? [part.original] : []),
    word_count: words.length,
  };
}

/** A filler or a long pause on the timeline of a take. */
export type TimelineMark =
  | { kind: "filler"; start_ms: number; text: string }
  | { kind: "pause"; start_ms: number; duration_ms: number };

/**
 * Fillers and long pauses in the order they happen. Analyses stored before pause positions were kept
 * have no pauses; theirs are found again from the transcript words.
 */
export function timelineMarks(metrics: { fillers: Filler[]; pauses: Pause[] | null }, words: Word[] = []): TimelineMark[] {
  const fillers: TimelineMark[] = metrics.fillers.map((filler) => ({ kind: "filler", start_ms: filler.start_ms, text: filler.text }));
  const pauses: TimelineMark[] = (metrics.pauses ?? longPauses(words)).map((pause) => ({ kind: "pause", ...pause }));
  return [...fillers, ...pauses].sort((a, b) => a.start_ms - b.start_ms);
}

/** The coach's label for one mark, stored with the mark it describes. */
export type MomentLabel = { kind: TimelineMark["kind"]; at_ms: number; label: string };

/** Pairs the coach's labels with the marks they describe, in order; a mark without a label gets none. */
export function pairMomentLabels(marks: TimelineMark[], labels: string[]): MomentLabel[] {
  return marks.flatMap((mark, index) => {
    const label = labels[index]?.trim();
    return label ? [{ kind: mark.kind, at_ms: mark.start_ms, label }] : [];
  });
}

/** What a mark is called when the coach wrote no label for it: “um”, or 2.1 s pause. */
export function fallbackMomentLabel(mark: TimelineMark): string {
  return mark.kind === "filler" ? `“${mark.text}”` : `${(mark.duration_ms / 1000).toFixed(1)} s pause`;
}

/** The words just before and after a mark, so the coach can say where it happened. */
export function markContext(words: Word[], mark: TimelineMark, span = 4): { before: string; after: string } {
  const join = (part: Word[]) => part.map((word) => word.text.trim()).filter(Boolean).join(" ");
  if (mark.kind === "filler") {
    const index = words.findIndex((word) => word.start_ms === mark.start_ms);
    if (index < 0) return { before: "", after: "" };
    return { before: join(words.slice(Math.max(0, index - span), index)), after: join(words.slice(index + 1, index + 1 + span)) };
  }
  const index = words.findIndex((word) => word.end_ms === mark.start_ms);
  if (index < 0) return { before: "", after: "" };
  return { before: join(words.slice(Math.max(0, index + 1 - span), index + 1)), after: join(words.slice(index + 1, index + 1 + span)) };
}

/** A stored analysis read back with its shape checked; null when the core numbers are missing. */
export type StoredMetrics = {
  duration_ms: number | null;
  speaking_ms: number | null;
  rate: number;
  rate_unit: "wpm" | "cpm";
  target_rate: number;
  fillers: Filler[];
  filler_count: number;
  /** Null for analyses stored before pause positions were kept. */
  pauses: Pause[] | null;
  long_pauses: number;
  longest_pause_ms: number;
  script_coverage: number;
};

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function parseStoredMetrics(json: string | null): StoredMetrics | null {
  if (!json) return null;
  let raw: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    raw = parsed as Record<string, unknown>;
  } catch {
    return null;
  }
  const { rate, rate_unit: unit, target_rate: target, filler_count: fillerCount, long_pauses: longPauseCount, script_coverage: coverage } = raw;
  if (!isNumber(rate) || (unit !== "wpm" && unit !== "cpm") || !isNumber(target) || !isNumber(fillerCount)
    || !isNumber(longPauseCount) || !isNumber(coverage)) return null;
  const fillers = Array.isArray(raw.fillers)
    ? raw.fillers.flatMap((item: unknown) => {
      const filler = item as Partial<Filler> | null;
      return filler && typeof filler.text === "string" && isNumber(filler.start_ms) ? [{ text: filler.text, start_ms: filler.start_ms }] : [];
    })
    : [];
  const pauses = Array.isArray(raw.pauses)
    ? raw.pauses.flatMap((item: unknown) => {
      const pause = item as Partial<Pause> | null;
      return pause && isNumber(pause.start_ms) && isNumber(pause.duration_ms) ? [{ start_ms: pause.start_ms, duration_ms: pause.duration_ms }] : [];
    })
    : null;
  return {
    duration_ms: isNumber(raw.duration_ms) ? raw.duration_ms : null,
    speaking_ms: isNumber(raw.speaking_ms) ? raw.speaking_ms : null,
    rate,
    rate_unit: unit,
    target_rate: target,
    fillers,
    filler_count: fillerCount,
    pauses,
    long_pauses: longPauseCount,
    longest_pause_ms: isNumber(raw.longest_pause_ms) ? raw.longest_pause_ms : 0,
    script_coverage: coverage,
  };
}

/** One part of the transcript as the Feedback screen shows it. */
export type TranscriptPiece =
  | { kind: "text"; text: string }
  | { kind: "filler"; text: string }
  | { kind: "pause"; duration_ms: number };

/** The transcript as runs of text, with each counted filler and each long pause marked where it happened. */
export function transcriptPieces(words: Word[], fillers: Filler[]): TranscriptPiece[] {
  const counted = new Set(fillers.map((filler) => `${filler.start_ms}:${normalizeFiller(filler.text)}`));
  const pieces: TranscriptPiece[] = [];
  let previousEnd: number | null = null;
  for (const word of words) {
    const text = word.text.trim();
    if (!text) continue;
    if (previousEnd !== null && word.start_ms - previousEnd >= LONG_PAUSE_MS) {
      pieces.push({ kind: "pause", duration_ms: word.start_ms - previousEnd });
    }
    previousEnd = word.end_ms;
    if (counted.has(`${word.start_ms}:${normalizeFiller(text)}`)) {
      pieces.push({ kind: "filler", text });
      continue;
    }
    const last = pieces.at(-1);
    if (last?.kind === "text") last.text += /^[.,!?;:…]/.test(text) ? text : ` ${text}`;
    else pieces.push({ kind: "text", text });
  }
  return pieces;
}

export function annotateTranscript(words: Word[]) {
  let text = "";
  let previousEnd = 0;
  for (const word of words) {
    const gap = word.start_ms - previousEnd;
    if (text && gap >= 1000) text += ` [pause ${(gap / 1000).toFixed(1)}s] `;
    else if (text && !/^[.,!?;:]/.test(word.text.trim())) text += " ";
    text += word.text.trim();
    previousEnd = word.end_ms;
  }
  return text;
}
