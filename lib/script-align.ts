import { fillersFor, normalizeFiller } from "./fillers";
import { isCharacterRate } from "./speech-metrics";

export type ScriptToken = { text: string; norm: string; start: number; end: number };

const WORD_TOKEN_PATTERN = /[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*/gu;

function wordSegments(text: string, language: string) {
  const base = language.toLowerCase().split(/[-_]/, 1)[0] || undefined;
  const fallback = () => Array.from(text.matchAll(WORD_TOKEN_PATTERN), (match) => ({
    segment: match[0],
    index: match.index ?? 0,
  }));
  if (typeof Intl.Segmenter !== "function") return fallback();
  try {
    return Array.from(new Intl.Segmenter(base, { granularity: "word" }).segment(text))
      .filter((segment) => segment.isWordLike);
  } catch {
    try {
      return Array.from(new Intl.Segmenter(undefined, { granularity: "word" }).segment(text))
        .filter((segment) => segment.isWordLike);
    } catch {
      return fallback();
    }
  }
}

export function tokenizeScript(script: string, language: string): ScriptToken[] {
  if (isCharacterRate(language)) {
    const tokens: ScriptToken[] = [];
    let offset = 0;
    for (const character of script) {
      const start = offset;
      offset += character.length;
      if (/[\p{L}\p{N}]/u.test(character)) {
        tokens.push({ text: character, norm: normalizeFiller(character), start, end: offset });
      }
    }
    return tokens;
  }

  return wordSegments(script, language).flatMap((segment) => {
    const norm = normalizeFiller(segment.segment);
    return norm
      ? [{ text: segment.segment, norm, start: segment.index, end: segment.index + segment.segment.length }]
      : [];
  });
}

export function tokenizeSpoken(text: string, language: string): string[] {
  const segments = isCharacterRate(language)
    ? Array.from(text).filter((character) => /[\p{L}\p{N}]/u.test(character))
    : wordSegments(text, language).map((segment) => segment.segment);
  return segments.map(normalizeFiller).filter(Boolean);
}

function differsByAtMostOne(left: string, right: string) {
  const a = Array.from(left);
  const b = Array.from(right);
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let differences = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }
    differences += 1;
    if (differences > 1) return false;
    if (a.length > b.length) i += 1;
    else if (b.length > a.length) j += 1;
    else {
      i += 1;
      j += 1;
    }
  }
  return differences + Number(i < a.length || j < b.length) <= 1;
}

function tokensMatch(left: string, right: string, characterRate: boolean) {
  const leftLength = Array.from(left).length;
  const rightLength = Array.from(right).length;
  return left === right
    || (!characterRate && leftLength >= 4 && rightLength >= 4 && differsByAtMostOne(left, right));
}

function lcsAlignment(tail: string[], script: string[], characterRate: boolean) {
  const table = Array.from({ length: tail.length + 1 }, () => new Uint16Array(script.length + 1));
  for (let i = tail.length - 1; i >= 0; i -= 1) {
    for (let j = script.length - 1; j >= 0; j -= 1) {
      table[i][j] = tokensMatch(tail[i], script[j], characterRate)
        ? table[i + 1][j + 1] + 1
        : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }

  let i = 0;
  let j = 0;
  let lastMatchedScriptIndex = -1;
  while (i < tail.length && j < script.length) {
    if (tokensMatch(tail[i], script[j], characterRate)) {
      lastMatchedScriptIndex = j;
      i += 1;
      j += 1;
    } else if (table[i][j + 1] >= table[i + 1][j]) {
      j += 1;
    } else {
      i += 1;
    }
  }
  return { score: table[0][0], lastMatchedScriptIndex };
}

export function advanceCursor(
  script: string[],
  cursor: number,
  spoken: string[],
  language = "",
  window?: number,
): number {
  const current = Math.max(0, Math.min(script.length, Math.floor(cursor)));
  if (!script.length || current >= script.length) return current;
  const characterRate = language ? isCharacterRate(language) : script.every((token) => Array.from(token).length === 1);
  const windowSize = window ?? (characterRate ? 60 : 30);
  const tailSize = characterRate ? 8 : 6;
  const threshold = characterRate ? 3 : 2;
  const scriptTokenSet = new Set(script);
  const fillerSet = fillersFor(language);
  const tail = spoken
    .filter((token) => !fillerSet.has(token) || scriptTokenSet.has(token))
    .slice(-tailSize);
  if (tail.length < threshold) return current;

  let bestScore = 0;
  let bestCursor = current;
  const lastEnd = Math.min(script.length, current + windowSize);
  for (let end = current + 1; end <= lastEnd; end += 1) {
    const start = Math.max(0, end - tailSize - 2);
    const alignment = lcsAlignment(tail, script.slice(start, end), characterRate);
    if (alignment.score > bestScore) {
      bestScore = alignment.score;
      bestCursor = start + alignment.lastMatchedScriptIndex + 1;
    }
  }
  return bestScore >= threshold ? Math.max(current, bestCursor) : current;
}
