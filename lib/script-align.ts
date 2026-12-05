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

/** Where the words of the tail stand in the script, in the same order: as many of them as can be matched. */
function lcsAlignment(tail: string[], script: string[], characterRate: boolean): number[] {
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
  const matched: number[] = [];
  while (i < tail.length && j < script.length) {
    if (tokensMatch(tail[i], script[j], characterRate)) {
      matched.push(j);
      i += 1;
      j += 1;
    } else if (table[i][j + 1] >= table[i + 1][j]) {
      j += 1;
    } else {
      i += 1;
    }
  }
  return matched;
}

/**
 * Where the speaker stands in the script, given the words heard so far: the place where the newest of them fit best.
 * The cursor never goes back, so a wrong move ahead would last for the rest of the take. Half of the newest words must
 * fit there, and no fewer than anywhere behind the cursor, or the speaker is only saying those words again. The more
 * of the script a move passes over unheard, the better they must fit: to skip a sentence, nearly all of them.
 */
export function advanceCursor(script: string[], cursor: number, spoken: string[], language = ""): number {
  const current = Math.max(0, Math.min(script.length, Math.floor(cursor)));
  if (!script.length || current >= script.length) return current;
  const characterRate = language ? isCharacterRate(language) : script.every((token) => Array.from(token).length === 1);
  const reach = characterRate ? 120 : 60;
  const tailSize = characterRate ? 8 : 6;
  const threshold = characterRate ? 3 : 2;
  const scriptTokenSet = new Set(script);
  const fillerSet = fillersFor(language);
  const tail = spoken
    .filter((token) => !fillerSet.has(token) || scriptTokenSet.has(token))
    .slice(-tailSize);
  if (tail.length < threshold) return current;

  let bestBehind = 0;
  let bestAhead = 0;
  let bestCursor = current;
  const lastEnd = Math.min(script.length, current + reach);
  for (let end = 1; end <= lastEnd; end += 1) {
    // A window that does not end with one of the words heard fits no better than the one before it.
    if (!tail.some((token) => tokensMatch(token, script[end - 1], characterRate))) continue;
    const start = Math.max(0, end - tailSize - 2);
    const matched = lcsAlignment(tail, script.slice(start, end), characterRate).map((index) => start + index);
    if (end <= current) {
      bestBehind = Math.max(bestBehind, matched.length);
      continue;
    }
    const reached = matched[matched.length - 1] + 1;
    const unheard = Math.max(0, reached - current - matched.filter((index) => index >= current).length);
    // Four words passed over unheard outweigh one that fits, up to where nearly all of the tail has to fit.
    const score = matched.length - Math.min(tailSize / 2 - 1, Math.floor(unheard / 4));
    if (score > bestAhead) {
      bestAhead = score;
      bestCursor = reached;
    }
  }
  const needed = Math.max(threshold, Math.ceil(tail.length / 2), bestBehind);
  return bestAhead >= needed ? Math.max(current, bestCursor) : current;
}

/**
 * The cursor after the browser reports what it has heard. The results hold everything since the recogniser started,
 * the newest words last, whether they are final or still a guess.
 */
export function followResults(
  script: string[],
  cursor: number,
  results: ArrayLike<{ [index: number]: { transcript: string } }>,
  language: string,
): number {
  const heard = Array.from(results, (result) => result[0]?.transcript ?? "").join(" ");
  return advanceCursor(script, cursor, tokenizeSpoken(heard, language), language);
}
