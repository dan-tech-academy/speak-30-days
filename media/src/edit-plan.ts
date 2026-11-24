export const MAX_PAUSE_MS = 700;
export const KEEP_PAUSE_MS = 300;
export const KEEP_EDGE_MS = 200;
export const SPEECH_PADDING_MS = 60;
export const MERGE_GAP_MS = 80;
export const MIN_SEGMENT_MS = 120;

export const FILLERS = new Set([
  "um", "umm", "uh", "uhh", "uhm", "hm", "hmm", "mm", "ah", "ahh",
  "aa", "er", "erm", "eh", "ờ", "ừ", "ừm", "ừmm", "ơ", "ê", "ể",
  "à", "ạ", "a",
]);

export type Word = { text: string; start_ms: number; end_ms: number };
export type Removed = { start_ms: number; end_ms: number; reason: "silence" | "filler" };
export type EditOptions = { denoise: boolean; cut_silence: boolean; cut_fillers: boolean };
export type EditPlan = {
  segments: [number, number][];
  removed: Removed[];
  removed_ms: number;
  fallback: boolean;
};

export function normalizeFiller(text: string): string {
  return text.normalize("NFC").toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "")
    .replace(/(.)\1{2,}/gu, "$1$1");
}

function unionIntervals(intervals: Removed[], durationMs: number): Removed[] {
  const sorted = intervals
    .map((item) => ({
      start_ms: Math.max(0, Math.min(durationMs, item.start_ms)),
      end_ms: Math.max(0, Math.min(durationMs, item.end_ms)),
      reason: item.reason,
    }))
    .filter((item) => item.end_ms > item.start_ms)
    .sort((a, b) => a.start_ms - b.start_ms);
  const result: Removed[] = [];
  for (const item of sorted) {
    const last = result.at(-1);
    if (!last || item.start_ms > last.end_ms) {
      result.push({ ...item });
    } else {
      last.end_ms = Math.max(last.end_ms, item.end_ms);
      if (item.reason === "silence") last.reason = "silence";
    }
  }
  return result;
}

function silenceCuts(durationMs: number, silences: [number, number][]): Removed[] {
  return unionIntervals(silences.flatMap(([rawStart, rawEnd]) => {
    const start = Math.max(0, Math.min(durationMs, rawStart));
    const end = Math.max(start, Math.min(durationMs, rawEnd));
    if (end <= start) return [];
    if (start === 0 && end === durationMs) {
      return [{ start_ms: 0, end_ms: Math.max(0, durationMs - KEEP_EDGE_MS), reason: "silence" as const }];
    }
    if (start === 0) return [{ start_ms: 0, end_ms: Math.max(0, end - KEEP_EDGE_MS + SPEECH_PADDING_MS), reason: "silence" as const }];
    if (end === durationMs) return [{ start_ms: Math.min(durationMs, start + KEEP_EDGE_MS - SPEECH_PADDING_MS), end_ms: durationMs, reason: "silence" as const }];
    if (end - start <= MAX_PAUSE_MS) return [];
    const padding = Math.max(0, Math.floor(KEEP_PAUSE_MS / 2) - SPEECH_PADDING_MS);
    return [{ start_ms: start + padding, end_ms: end - padding, reason: "silence" as const }];
  }), durationMs);
}

function complement(durationMs: number, cuts: Removed[]): [number, number][] {
  const result: [number, number][] = [];
  let cursor = 0;
  for (const cut of cuts) {
    if (cut.start_ms > cursor) result.push([cursor, cut.start_ms]);
    cursor = Math.max(cursor, cut.end_ms);
  }
  if (cursor < durationMs) result.push([cursor, durationMs]);
  return result;
}

function capSegments(segments: [number, number][]): [number, number][] {
  const result = segments.map(([start, end]) => [start, end] as [number, number]);
  while (result.length > 400) {
    let smallest = 0;
    for (let index = 1; index < result.length - 1; index += 1) {
      if (result[index][0] - result[index - 1][1] < result[smallest + 1][0] - result[smallest][1]) smallest = index - 1;
    }
    result.splice(smallest, 2, [result[smallest][0], result[smallest + 1][1]]);
  }
  return result;
}

function makePlan(durationMs: number, cuts: Removed[]): EditPlan {
  let segments = complement(durationMs, cuts)
    .map(([start, end]) => [
      Math.max(0, start - SPEECH_PADDING_MS),
      Math.min(durationMs, end + SPEECH_PADDING_MS),
    ] as [number, number])
    .filter(([start, end]) => end - start >= MIN_SEGMENT_MS);
  const merged: [number, number][] = [];
  for (const segment of segments) {
    const last = merged.at(-1);
    if (last && segment[0] - last[1] < MERGE_GAP_MS) last[1] = segment[1];
    else merged.push(segment);
  }
  segments = capSegments(merged);
  const removed: Removed[] = [];
  let cursor = 0;
  for (const [start, end] of segments) {
    if (start > cursor) {
      const match = cuts
        .filter((cut) => cut.end_ms > cursor && cut.start_ms < start)
        .reduce((best, cut) => !best || cut.end_ms - cut.start_ms > best.end_ms - best.start_ms ? cut : best, null as Removed | null);
      removed.push({ start_ms: cursor, end_ms: start, reason: match?.reason ?? "silence" });
    }
    cursor = Math.max(cursor, end);
  }
  if (cursor < durationMs) {
    const match = cuts.find((cut) => cut.end_ms >= cursor && cut.start_ms < durationMs);
    removed.push({ start_ms: cursor, end_ms: durationMs, reason: match?.reason ?? "silence" });
  }
  return {
    segments,
    removed,
    removed_ms: removed.reduce((sum, item) => sum + item.end_ms - item.start_ms, 0),
    fallback: false,
  };
}

function fillerCuts(
  durationMs: number,
  silences: [number, number][],
  words: Word[],
  script: string,
  languageCode: string,
): Removed[] {
  const scriptWords = new Set((script.normalize("NFC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).map(normalizeFiller));
  const cuts: Removed[] = [];
  const sortedWords = words
    .map((word) => ({
      text: normalizeFiller(word.text),
      start_ms: Math.max(0, Math.min(durationMs, word.start_ms)),
      end_ms: Math.max(0, Math.min(durationMs, word.end_ms)),
    }))
    .filter((word) => word.end_ms > word.start_ms)
    .sort((a, b) => a.start_ms - b.start_ms);
  for (const word of sortedWords) {
    if (
      FILLERS.has(word.text)
      && !(languageCode === "en" && word.text === "a")
      && !scriptWords.has(word.text)
    ) {
      cuts.push({ start_ms: word.start_ms, end_ms: word.end_ms, reason: "filler" });
    }
  }
  const silent = silences
    .map(([start, end]) => [Math.max(0, start), Math.min(durationMs, end)] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  let cursor = 0;
  for (const [start, end] of silent) {
    if (start > cursor) addGaps(cursor, start);
    cursor = Math.max(cursor, end);
  }
  if (cursor < durationMs) addGaps(cursor, durationMs);
  return cuts;

  function addGaps(spanStart: number, spanEnd: number) {
    const spanWords = sortedWords.filter((word) => word.start_ms < spanEnd && word.end_ms > spanStart);
    let edge = spanStart;
    for (const word of spanWords) {
      const start = Math.max(spanStart, word.start_ms);
      const end = Math.min(spanEnd, word.end_ms);
      const gap = start - edge;
      if (gap >= 250 && gap <= 1500) cuts.push({ start_ms: edge, end_ms: start, reason: "filler" });
      edge = Math.max(edge, end);
    }
    const gap = spanEnd - edge;
    if (gap >= 250 && gap <= 1500) cuts.push({ start_ms: edge, end_ms: spanEnd, reason: "filler" });
  }
}

export function planEdit({
  durationMs,
  silences,
  words,
  script,
  language,
  options,
}: {
  durationMs: number;
  silences: [number, number][];
  words: Word[];
  script: string;
  language: string;
  options: EditOptions;
}): EditPlan {
  const duration = Math.max(0, durationMs);
  const silence = options.cut_silence ? silenceCuts(duration, silences) : [];
  const fallback = options.cut_fillers && words.length === 0;
  const languageCode = language.toLowerCase().split(/[-_]/, 1)[0];
  const cuts = fallback
    ? silence
    : unionIntervals([
      ...silence,
      ...(options.cut_fillers ? fillerCuts(duration, silences, words, script, languageCode) : []),
    ], duration);
  let plan = makePlan(duration, cuts);
  if (!fallback && duration > 0 && duration - plan.removed_ms < duration * 0.4) {
    plan = makePlan(duration, silence);
    plan.fallback = true;
  } else {
    plan.fallback = fallback;
  }
  return plan;
}
