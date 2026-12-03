import { tokenizeScript } from "./script-align";
import { scriptParagraphs } from "./script-rules";
import { usesCharacterUnits } from "./speaking-rate";

/** A run of a script's text, marked where a proposal changed it. */
export type MarkedRun = { text: string; mark: boolean };
/** One paragraph of a script as its runs, in reading order. */
export type MarkedParagraph = MarkedRun[];
/** A proposal's two readings: its own text with what it adds marked, and the saved text with what it takes out. */
export type MarkedProposal = { suggested: MarkedParagraph[]; current: MarkedParagraph[] };

/**
 * The most table cells one marking fills (about 8 MB). A whole 6,000-character script in a word language stays
 * under it; past it, the changed paragraphs are marked whole.
 */
export const MARK_CELL_BUDGET = 4_000_000;

type Kind = "word" | "punct" | "space" | "break";
type Token = { text: string; kind: Kind; key: string };

/** A break holds a line break with the spaces around it; a space is a run of other spaces; anything else stands alone. */
const GAP_PATTERN = /[^\S\r\n]*[\r\n]\s*|\s+|\S/gu;
const LETTER = /[\p{L}\p{N}]/u;
const SPACE = /^\s+$/u;

function token(text: string, kind: Kind): Token {
  // Text is compared as written (case, punctuation and marks count), in one Unicode form; all spaces are alike.
  const key = kind === "space" ? " " : kind === "break" ? "\n" : text.normalize("NFC");
  return { text, kind, key };
}

function gapTokens(gap: string): Token[] {
  return Array.from(gap.matchAll(GAP_PATTERN), ([part]) =>
    token(part, /[\r\n]/.test(part) ? "break" : SPACE.test(part) ? "space" : "punct"));
}

function graphemes(text: string): string[] {
  if (typeof Intl.Segmenter !== "function") return Array.from(text);
  return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (part) => part.segment);
}

/**
 * A script as tokens that cover every character: words (the teleprompter's word boundaries, or each grapheme in a
 * character language, so a Thai tone mark stays with its letter), punctuation one by one, spaces and line breaks.
 */
function tokenize(text: string, language: string): Token[] {
  if (usesCharacterUnits(language)) {
    const tokens: Token[] = [];
    for (const part of graphemes(text)) {
      if (!SPACE.test(part)) {
        tokens.push(token(part, LETTER.test(part) ? "word" : "punct"));
        continue;
      }
      // Spaces and line breaks come one grapheme at a time: a run of them is one token.
      const last = tokens[tokens.length - 1];
      const run = last && (last.kind === "space" || last.kind === "break") ? tokens.pop()!.text + part : part;
      tokens.push(...gapTokens(run));
    }
    return tokens;
  }
  const tokens: Token[] = [];
  let offset = 0;
  for (const word of tokenizeScript(text, language)) {
    tokens.push(...gapTokens(text.slice(offset, word.start)), token(word.text, "word"));
    offset = word.end;
  }
  tokens.push(...gapTokens(text.slice(offset)));
  return tokens;
}

/**
 * Which tokens of each side the other side keeps: the longest common subsequence of the tokens that are not
 * spaces, over the whole script at once, after the common start and end are set aside. Null when the table
 * would pass the budget.
 */
function keptTokens(before: Token[], after: Token[], budget: number): [boolean[], boolean[]] | null {
  const a = before.flatMap((item, index) => (item.kind === "space" ? [] : [index]));
  const b = after.flatMap((item, index) => (item.kind === "space" ? [] : [index]));
  const keptA = before.map(() => false);
  const keptB = after.map(() => false);
  const same = (i: number, j: number) => before[a[i]].key === after[b[j]].key;
  let start = 0;
  while (start < a.length && start < b.length && same(start, start)) {
    keptA[a[start]] = keptB[b[start]] = true;
    start += 1;
  }
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && same(endA - 1, endB - 1)) {
    endA -= 1;
    endB -= 1;
    keptA[a[endA]] = keptB[b[endB]] = true;
  }
  const n = endA - start;
  const m = endB - start;
  if ((n + 1) * (m + 1) > budget) return null;
  // table[i * (m + 1) + j]: the longest common run of the middle's tokens from i (before) and j (after) on.
  const table = new Uint16Array((n + 1) * (m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      table[i * (m + 1) + j] = same(start + i, start + j)
        ? table[(i + 1) * (m + 1) + j + 1] + 1
        : Math.max(table[(i + 1) * (m + 1) + j], table[i * (m + 1) + j + 1]);
    }
  }
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (same(start + i, start + j)) {
      keptA[a[start + i]] = keptB[b[start + j]] = true;
      i += 1;
      j += 1;
    } else if (table[(i + 1) * (m + 1) + j] >= table[i * (m + 1) + j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return [keptA, keptB];
}

/**
 * The marks of one side: every word or punctuation mark the other side does not keep; one or two unchanged ones
 * between two changes join the mark, so a rewritten phrase reads as one; a space is marked between two marked
 * tokens of its paragraph. Line breaks are never marked.
 */
function marksOf(tokens: Token[], kept: boolean[]): boolean[] {
  const marks = tokens.map((item, index) => (item.kind === "word" || item.kind === "punct") && !kept[index]);
  const solid = tokens.flatMap((item, index) => (item.kind === "space" ? [] : [index]));
  let lastMark = -1;
  solid.forEach((index, position) => {
    if (tokens[index].kind === "break") {
      lastMark = -1;
      return;
    }
    if (!marks[index]) return;
    if (lastMark >= 0 && position - lastMark <= 3) {
      for (let between = lastMark + 1; between < position; between += 1) marks[solid[between]] = true;
    }
    lastMark = position;
  });
  tokens.forEach((item, index) => {
    if (item.kind !== "space") return;
    const previous = tokens[index - 1];
    const next = tokens[index + 1];
    marks[index] = Boolean(previous && next && marks[index - 1] && marks[index + 1]);
  });
  return marks;
}

/** Tokens as paragraphs of runs, as the script reads (`scriptParagraphs`): one per line, trimmed, none empty. */
function paragraphsOf(tokens: Token[], marks: boolean[]): MarkedParagraph[] {
  const paragraphs: MarkedParagraph[] = [];
  let line: { text: string; mark: boolean; kind: Kind }[] = [];
  const close = () => {
    while (line.length && line[0].kind === "space") line.shift();
    while (line.length && line[line.length - 1].kind === "space") line.pop();
    if (!line.length) return;
    const runs: MarkedParagraph = [];
    for (const part of line) {
      const last = runs[runs.length - 1];
      if (last && last.mark === part.mark) last.text += part.text;
      else runs.push({ text: part.text, mark: part.mark });
    }
    paragraphs.push(runs);
    line = [];
  };
  tokens.forEach((item, index) => {
    if (item.kind === "break") close();
    else line.push({ text: item.text, mark: marks[index], kind: item.kind });
  });
  close();
  return paragraphs;
}

/** Past the budget: paragraphs compared whole, and each one the other side does not keep marked whole. */
function markParagraphs(current: string, proposal: string): MarkedProposal {
  const before = scriptParagraphs(current);
  const after = scriptParagraphs(proposal);
  const keptBefore = before.map(() => false);
  const keptAfter = after.map(() => false);
  const table = Array.from({ length: before.length + 1 }, () => new Uint16Array(after.length + 1));
  for (let i = before.length - 1; i >= 0; i -= 1) {
    for (let j = after.length - 1; j >= 0; j -= 1) {
      table[i][j] = before[i] === after[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  let i = 0;
  let j = 0;
  while (i < before.length && j < after.length) {
    if (before[i] === after[j]) {
      keptBefore[i] = keptAfter[j] = true;
      i += 1;
      j += 1;
    } else if (table[i + 1][j] >= table[i][j + 1]) i += 1;
    else j += 1;
  }
  return {
    suggested: after.map((text, index) => [{ text, mark: !keptAfter[index] }]),
    current: before.map((text, index) => [{ text, mark: !keptBefore[index] }]),
  };
}

/**
 * A proposal against the saved script, for the Suggested view (the proposal, with what it adds or changes marked)
 * and the Current view (the saved script, with what the proposal changes or removes marked). Each keeps its own
 * text and spacing, split into paragraphs as the script card shows them.
 */
export function markProposal(current: string, proposal: string, language: string, budget = MARK_CELL_BUDGET): MarkedProposal {
  const before = tokenize(current, language);
  const after = tokenize(proposal, language);
  const kept = keptTokens(before, after, budget);
  if (!kept) return markParagraphs(current, proposal);
  return {
    suggested: paragraphsOf(after, marksOf(after, kept[1])),
    current: paragraphsOf(before, marksOf(before, kept[0])),
  };
}
