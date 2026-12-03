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

/** The paragraphs a script reads as: one per line, trimmed, empty lines dropped. */
export function scriptParagraphs(text: string): string[] {
  return text.split(/\r\n?|\n/).map((line) => line.trim()).filter(Boolean);
}
