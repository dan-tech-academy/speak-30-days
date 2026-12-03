/**
 * Natural read-aloud pace per language, used to size 90-second scripts, estimate durations and give
 * the coach a realistic pace band. Units match speech-metrics: words for space-delimited languages
 * (each Vietnamese word is one syllable, "tiếng"), letters and digits for zh/ja/ko/th (no punctuation,
 * no Thai combining marks).
 *
 * Lengths are the recommended 90-second ranges from plans/reports/researcher-261129-1025-speaking-rate-norms.md:
 * English 200-230 words is the anchor, other languages scale by same-content reading-rate ratios
 * (IReST, Coupé et al. 2019, Pellegrino et al. 2011). Confidence is low for th, hi, id, ms, nl and sv;
 * recalibrate from production medians of takes with script_coverage >= 0.85.
 */
export type SpeakingUnit = "word" | "char";
export type SpeakingRate = { unit: SpeakingUnit; min: number; max: number };

export const SCRIPT_SECONDS = 90;

const CHARACTER_LANGUAGES = new Set(["zh", "ja", "ko", "th"]);

/** Recommended script length for 90 seconds, [min, max] units. */
const NINETY_SECOND_LENGTHS: Record<string, [number, number]> = {
  en: [200, 230],
  vi: [235, 270],
  ja: [350, 400],
  zh: [240, 275],
  ko: [320, 370],
  th: [490, 565],
  es: [170, 200],
  fr: [180, 210],
  de: [150, 175],
  pt: [170, 195],
  id: [145, 165],
  ms: [145, 165],
  it: [160, 180],
  ru: [165, 190],
  tr: [145, 170],
  pl: [150, 170],
  nl: [180, 205],
  sv: [175, 200],
  ar: [125, 145],
  hi: [200, 230],
};

/** Middle of the word-language ratios, for languages without their own row. */
const DEFAULT_WORD_LENGTH: [number, number] = [170, 200];
const DEFAULT_CHARACTER_LENGTH: [number, number] = [320, 370];

const WORD_PATTERN = /[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*/gu;
const CHARACTER_PATTERN = /[\p{L}\p{N}]/gu;

export function baseLanguage(language: string): string {
  return language.trim().toLowerCase().split(/[-_]/, 1)[0] ?? "";
}

export function usesCharacterUnits(language: string): boolean {
  return CHARACTER_LANGUAGES.has(baseLanguage(language));
}

function ninetySecondLength(language: string): [number, number] {
  const base = baseLanguage(language);
  return NINETY_SECOND_LENGTHS[base] ?? (usesCharacterUnits(base) ? DEFAULT_CHARACTER_LENGTH : DEFAULT_WORD_LENGTH);
}

/** Natural presentation pace in units per minute (pauses included, as the app measures it). */
export function speakingRate(language: string): SpeakingRate {
  const [min, max] = ninetySecondLength(language);
  const minutes = SCRIPT_SECONDS / 60;
  return { unit: usesCharacterUnits(language) ? "char" : "word", min: Math.round(min / minutes), max: Math.round(max / minutes) };
}

/** Counts the units a speaker says: words (syllables for Vietnamese) or letters for character-based scripts. */
export function countSpokenUnits(text: string, language: string): number {
  const normalized = text.normalize("NFKC");
  return usesCharacterUnits(language)
    ? normalized.match(CHARACTER_PATTERN)?.length ?? 0
    : normalized.match(WORD_PATTERN)?.length ?? 0;
}

export function scriptTarget(language: string, seconds = SCRIPT_SECONDS) {
  const [min90, max90] = ninetySecondLength(language);
  const scale = seconds / SCRIPT_SECONDS;
  const min = Math.round(min90 * scale);
  const max = Math.round(max90 * scale);
  return { unit: usesCharacterUnits(language) ? "char" as const : "word" as const, min, max, ideal: Math.round((min + max) / 2) };
}

/** Seconds a script takes at the middle of the natural pace band, rounded to 5 s. */
export function estimateSeconds(units: number, language: string): number {
  const rate = speakingRate(language);
  const perMinute = (rate.min + rate.max) / 2;
  return Math.max(5, Math.round(units / perMinute * 60 / 5) * 5);
}

export function scriptStats(script: string, language: string) {
  const units = countSpokenUnits(script, language);
  return { units, unit: speakingRate(language).unit, seconds: estimateSeconds(units, language) };
}

/** Prompt hint for the requested script length. */
export function scriptLengthHint(language: string, seconds = SCRIPT_SECONDS): string {
  const target = scriptTarget(language, seconds);
  if (target.unit === "char") return `${target.min}-${target.max} characters, not counting spaces or punctuation`;
  if (baseLanguage(language) === "vi") return `${target.min}-${target.max} Vietnamese syllables ("tiếng", the space-separated units)`;
  return `${target.min}-${target.max} words`;
}

/** What a script's length is counted in, as a prompt names it: words, Vietnamese syllables or characters. */
export function spokenUnitName(language: string): string {
  if (usesCharacterUnits(language)) return "characters (excluding spaces and punctuation)";
  return baseLanguage(language) === "vi" ? "syllables" : "words";
}

/** How far outside the target range a generated script may land before it is sent back for a rewrite. */
const LENGTH_TOLERANCE = 0.12;

/**
 * Checks a generated script against the target length. Returns null when it fits (with tolerance),
 * otherwise a rewrite instruction and how many units it is outside the accepted range.
 */
export function reviewScriptLength(script: string, language: string, seconds = SCRIPT_SECONDS): { issue: string; distance: number } | null {
  const target = scriptTarget(language, seconds);
  const units = countSpokenUnits(script, language);
  const lowest = Math.floor(target.min * (1 - LENGTH_TOLERANCE));
  const highest = Math.ceil(target.max * (1 + LENGTH_TOLERANCE));
  if (units >= lowest && units <= highest) return null;
  const unitName = spokenUnitName(language);
  return {
    issue: `The script has ${units} ${unitName}; it must have ${target.min}-${target.max} ${unitName} to fit ${seconds} seconds at a natural pace. ${units < lowest ? "Expand it" : "Shorten it"} while keeping the same content, voice and structure.`,
    distance: units < lowest ? lowest - units : units - highest,
  };
}
