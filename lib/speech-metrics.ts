import { fillersFor, normalizeFiller } from "./fillers";
import { SCRIPT_SECONDS, countSpokenUnits, speakingRate, usesCharacterUnits } from "./speaking-rate";

export type Word = { text: string; start_ms: number; end_ms: number };
export type WhisperResult = {
  segments?: { words?: { word?: string; text?: string; start?: number; end?: number }[] }[];
};
export type SpeechMetrics = {
  duration_ms: number;
  speaking_ms: number;
  rate: number;
  rate_unit: "wpm" | "cpm";
  target_rate: number;
  /** Comfortable presentation pace for the script language, same unit as rate. */
  natural_rate: { min: number; max: number };
  fillers: { text: string; start_ms: number }[];
  filler_count: number;
  long_pauses: number;
  longest_pause_ms: number;
  script_coverage: number;
  extra_words: string[];
  word_count: number;
};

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

export function computeMetrics({
  words, script, language, durationMs,
}: {
  words: Word[];
  script: string;
  language: string;
  durationMs: number;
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
  const pauses = words.slice(1).map((word, index) => Math.max(0, word.start_ms - words[index].end_ms));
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
    target_rate: Math.round(rateScriptUnits / (SCRIPT_SECONDS / 60)),
    natural_rate: { min: natural.min, max: natural.max },
    fillers,
    filler_count: fillers.length,
    long_pauses: pauses.filter((pause) => pause >= 1500).length,
    longest_pause_ms: Math.max(0, ...pauses),
    script_coverage: scriptUnits.length ? Math.round(length / scriptUnits.length * 100) / 100 : 0,
    extra_words: transcriptParts.flatMap((part, index) =>
      !matched.has(index) && !fillerSet.has(normalizeFiller(part.original)) ? [part.original] : []),
    word_count: words.length,
  };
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
