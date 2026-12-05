/**
 * Limits and text rules for a day's script that the script screens and the server share. Free of zod, so
 * client code can import them.
 */

/**
 * The longest script a person can save, and the longest the AI may propose, in characters. A script for the
 * longest take, 120 seconds, is under about 2,100 characters in any of the app's languages.
 */
export const MAX_SCRIPT_LENGTH = 6000;
/** The longest request to change a script: typed, a suggestion's "Try it" or a quick request. */
export const MAX_SCRIPT_REQUEST_LENGTH = 500;
/** A review suggests at most this many changes. */
export const MAX_SCRIPT_SUGGESTIONS = 3;

/** A script as it is saved: every line break a "\n", no space before or after. */
export function normalizeScript(text: string): string {
  return text.replace(/\r\n?/g, "\n").trim();
}

/** Where each paragraph of a script sits in its text: one per line, trimmed, empty lines dropped. */
export function paragraphRanges(text: string): { start: number; end: number }[] {
  return Array.from(text.matchAll(/\S(?:[^\r\n]*\S)?/g), (line) => ({ start: line.index, end: line.index + line[0].length }));
}

/** The paragraphs a script reads as: one per line, trimmed, empty lines dropped. */
export function scriptParagraphs(text: string): string[] {
  return paragraphRanges(text).map(({ start, end }) => text.slice(start, end));
}

/** Paragraphs as one script, a blank line between two. */
export function joinParagraphs(paragraphs: string[]): string {
  return paragraphs.flatMap((paragraph) => scriptParagraphs(paragraph)).join("\n\n");
}

/** The hook, the body and the closing each have a paragraph of their own at least. */
const MIN_SCRIPT_PARAGRAPHS = 3;

/**
 * Checks that a generated script is split into paragraphs. Returns null when it is, otherwise a rewrite
 * instruction and a distance no length miss reaches (`reviewScriptLength`), so a split script is always closer.
 */
export function reviewScriptParagraphs(script: string): { issue: string; distance: number } | null {
  if (scriptParagraphs(script).length >= MIN_SCRIPT_PARAGRAPHS) return null;
  return {
    issue: `The script must be split into at least ${MIN_SCRIPT_PARAGRAPHS} paragraphs: the hook, the beats of the body and the closing, each paragraph its own item.`,
    distance: MAX_SCRIPT_LENGTH,
  };
}
