import type { ReactNode } from "react";
import type { ScriptToken } from "@/lib/script-align";
import { paragraphRanges } from "@/lib/script-rules";

/** The script's paragraphs, each with the words it holds: from `first` up to, not including, `last`. */
function paragraphsWithWords(script: string, tokens: ScriptToken[]) {
  let reached = 0;
  return paragraphRanges(script).map(({ start, end }) => {
    const first = reached;
    while (reached < tokens.length && tokens[reached].start < end) reached += 1;
    return { start, end, first, last: reached };
  });
}

/** How many words each paragraph of the teleprompter holds. */
export function wordsPerParagraph(script: string, tokens: ScriptToken[]): number[] {
  return paragraphsWithWords(script, tokens).map(({ first, last }) => last - first);
}

/**
 * The script inside the teleprompter, in the paragraphs Prep shows. While the voice is followed, the part
 * already said is dimmed (`.said`) and the current word marked (`.now`), as the artboards draw them; otherwise
 * the text is plain.
 */
export function renderPrompter(
  script: string,
  tokens: ScriptToken[],
  cursor: number | null,
  refs: ((element: HTMLSpanElement | null) => void)[] | null,
): ReactNode {
  const word = (index: number, className?: string) => (
    <span key={`w${index}`} ref={refs?.[index]} className={className}>{tokens[index].text}</span>
  );
  return paragraphsWithWords(script, tokens).map(({ start, end, first, last }) => {
    // What stands before a word of the paragraph; before `last`, what stands after its final word.
    const gapBefore = (index: number) => script.slice(index === first ? start : tokens[index - 1].end, index === last ? end : tokens[index].start);
    const range = (from: number, to: number) => {
      const nodes: ReactNode[] = [];
      for (let index = from; index < to; index += 1) {
        if (index > from) nodes.push(gapBefore(index));
        nodes.push(word(index));
      }
      return nodes;
    };
    if (cursor === null || cursor < first || first === last) {
      return <p key={start}>{gapBefore(first)}{range(first, last)}{first < last && gapBefore(last)}</p>;
    }
    if (cursor >= last) {
      return <p key={start}><span className="said">{gapBefore(first)}{range(first, last)}{gapBefore(last)}</span></p>;
    }
    return (
      <p key={start}>
        {cursor > first ? <span className="said">{gapBefore(first)}{range(first, cursor)}</span> : gapBefore(first)}
        {cursor > first && gapBefore(cursor)}
        {word(cursor, "now")}
        {cursor + 1 < last && <>{gapBefore(cursor + 1)}{range(cursor + 1, last)}</>}
        {gapBefore(last)}
      </p>
    );
  });
}

/**
 * Where the text comes to rest while a word is read, from the paragraphs as they are laid out: on a whole line,
 * as the artboards draw it, with the line before the word's above it. When the spaces between paragraphs would
 * push the line after it out of the window, the word's own line comes to the top, so the speaker always sees
 * what to say next.
 */
export function restingOffset(
  paragraphs: { top: number; height: number }[],
  wordTop: number,
  lineHeight: number,
  windowHeight: number,
): number {
  const lines = paragraphs.flatMap(({ top, height }) =>
    Array.from({ length: Math.round(height / lineHeight) }, (_, line) => top + line * lineHeight));
  if (!lines.length) return 0;
  // A word's box starts a little above or below its line's top, depending on the font.
  const below = lines.findIndex((top) => top > wordTop + lineHeight / 2);
  const line = below < 0 ? lines.length - 1 : Math.max(0, below - 1);
  const before = Math.max(0, line - 1);
  const nextBottom = lines[Math.min(line + 1, lines.length - 1)] + lineHeight;
  // A pixel of play for the window's rounded height.
  return nextBottom - lines[before] <= windowHeight + 1 ? lines[before] : lines[line];
}

/**
 * Where the text stands when only the scroll speed tells how far the speaker is: the place being read stays in the
 * middle of the window, so a speaker a little behind the speed or ahead of it still finds the line. It crosses each
 * paragraph in the time its words take; a short last line and the space after it take no longer than that.
 */
export function pacedOffset(
  paragraphs: { top: number; height: number; words: number }[],
  wordsRead: number,
  windowHeight: number,
): number {
  let place = 0;
  let left = wordsRead;
  for (const [index, { top, height, words }] of paragraphs.entries()) {
    const end = paragraphs[index + 1]?.top ?? top + height;
    if (left < words) {
      place = top + (end - top) * left / words;
      break;
    }
    place = end;
    left -= words;
  }
  return Math.max(0, place - windowHeight / 2);
}
