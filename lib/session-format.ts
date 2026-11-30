/**
 * Strings and positions of the practice session screens (Prep, Record, Review, Feedback and the Free
 * result), built from a take's numbers. Pure, so the server and the browser write the same text.
 */
import { PACE_TOLERANCE, type PaceVerdict } from "./pace";
import { formatDuration } from "./format";

/** A share of a whole in percent, from 0 to 100, rounded to one decimal as the artboards round it (73.3, 75). */
export function shareOf(part: number, whole: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return 0;
  return Number(Math.min(100, Math.max(0, (part / whole) * 100)).toFixed(1));
}

/** The same share as a CSS percentage ("73.3%", "75%"). */
export function percentOf(part: number, whole: number): string {
  return `${shareOf(part, whole)}%`;
}

/** A length read aloud: "1 minute 28 seconds", "2 minutes", "45 seconds". */
export function spokenDuration(ms: number): string {
  const total = Number.isFinite(ms) ? Math.max(0, Math.round(ms / 1000)) : 0;
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  const parts: string[] = [];
  if (minutes) parts.push(`${minutes} ${minutes === 1 ? "minute" : "minutes"}`);
  if (seconds || !minutes) parts.push(`${seconds} ${seconds === 1 ? "second" : "seconds"}`);
  return parts.join(" ");
}

/**
 * A take's length against the journey's take length. Within the pace tolerance (10%) it is "Close to
 * 90 seconds"; otherwise the gap in whole seconds: "14 seconds over 90", "20 seconds under 90".
 */
export function lengthNote(durationMs: number, targetSeconds: number): string {
  const seconds = Math.round(durationMs / 1000);
  const gap = seconds - targetSeconds;
  if (Math.abs(gap) <= targetSeconds * PACE_TOLERANCE) return `Close to ${targetSeconds} seconds`;
  const count = Math.abs(gap);
  return `${count} ${count === 1 ? "second" : "seconds"} ${gap > 0 ? "over" : "under"} ${targetSeconds}`;
}

/** Where a length bar ends: a third past the take length, so its mark sits at 75% (02:00 for 90 seconds). */
export function lengthScaleSeconds(targetSeconds: number): number {
  return Math.round((targetSeconds * 4) / 3);
}

/** The pace after "Pace, ": "on target", "14% slow" or "8% fast". */
export function paceWords(verdict: PaceVerdict): string {
  if (verdict.kind === "on_target") return "on target";
  return `${verdict.percent}% ${verdict.kind}`;
}

/**
 * The pace gauge: a track from 60% to 140% of the target, the on-target zone (the target within the
 * pace tolerance) in its middle, and the dot at the measured rate.
 */
export function paceGauge(rate: number, target: number): { zoneLeft: string; zoneWidth: string; dot: string } {
  const low = target * 0.6;
  const span = target * 0.8;
  return {
    zoneLeft: percentOf(target * (1 - PACE_TOLERANCE) - low, span),
    zoneWidth: percentOf(target * PACE_TOLERANCE * 2, span),
    dot: percentOf(rate - low, span),
  };
}

/** The rate unit read aloud. */
export function spokenRateUnit(unit: "wpm" | "cpm", language: string): string {
  if (unit === "cpm") return "characters per minute";
  return language.toLowerCase().split(/[-_]/)[0] === "vi" ? "syllables per minute" : "words per minute";
}

/** The gauge's accessible name: "150 words per minute, inside the on-target zone around 140". */
export function paceGaugeLabel(rate: number, target: number, verdict: PaceVerdict, spokenUnit: string): string {
  const where = verdict.kind === "on_target" ? "inside" : verdict.kind === "fast" ? "above" : "below";
  return `${rate} ${spokenUnit}, ${where} the on-target zone around ${target}`;
}

/** "Filler words, 2.7 a minute". */
export function fillerCaption(perMinute: number): string {
  return `Filler words, ${(Number.isFinite(perMinute) ? perMinute : 0).toFixed(1)} a minute`;
}

/**
 * The caption under the long-pause figure: one pause gives its length ("Long pause, 2.1 s"), several
 * the longest ("Long pauses, longest 2.1 s"), none only the name. `space` sits between the number and
 * its unit (the phone artboard keeps them together with a no-break space).
 */
export function longPauseCaption(count: number, longestMs: number, space = " "): string {
  const seconds = `${(longestMs / 1000).toFixed(1)}${space}s`;
  if (count === 1) return `Long pause, ${seconds}`;
  if (count > 1 && longestMs > 0) return `Long pauses, longest ${seconds}`;
  return "Long pauses";
}

/** "a, b and c". */
function listOf(items: string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

type MarkForLabel = { kind: "filler"; start_ms: number } | { kind: "pause"; start_ms: number; duration_ms: number };

/**
 * The marked timeline's accessible name: "Timeline of 1 minute 28 seconds. Filler words at 3, 16, 52
 * and 65 seconds. A long pause of 2.1 seconds at 38 seconds."
 */
export function timelineLabel(durationMs: number, marks: MarkForLabel[]): string {
  const at = (mark: MarkForLabel) => String(Math.round(mark.start_ms / 1000));
  const fillers = marks.filter((mark) => mark.kind === "filler");
  const pauses = marks.filter((mark): mark is Extract<MarkForLabel, { kind: "pause" }> => mark.kind === "pause");
  const sentences = [`Timeline of ${spokenDuration(durationMs)}.`];
  if (fillers.length === 1) sentences.push(`A filler word at ${at(fillers[0])} seconds.`);
  if (fillers.length > 1) sentences.push(`Filler words at ${listOf(fillers.map(at))} seconds.`);
  if (pauses.length === 1) {
    sentences.push(`A long pause of ${(pauses[0].duration_ms / 1000).toFixed(1)} seconds at ${at(pauses[0])} seconds.`);
  }
  if (pauses.length > 1) sentences.push(`Long pauses at ${listOf(pauses.map(at))} seconds.`);
  return sentences.join(" ");
}

/** "210 words", "1 word"; syllables for Vietnamese, characters for Chinese, Japanese, Korean and Thai. */
export function scriptUnitsLabel(units: number, unit: "word" | "syllable" | "char"): string {
  const name = unit === "char" ? "character" : unit;
  return `${units} ${units === 1 ? name : `${name}s`}`;
}

/** The characters of a counting clock ("00:44"), so each digit can sit in its own cell. */
export function clockCharacters(ms: number): string[] {
  return [...formatDuration(ms)];
}

/** Bars of the live voice wave, as the artboards draw it: 30 strokes 8 apart around the middle of a 240 by 28 box. */
export const WAVE_BARS = 30;

/** The wave's path for levels from 0 (silence, a 4-unit stroke) to 1 (a 22-unit stroke), newest last. */
export function wavePath(levels: readonly number[]): string {
  const padded = Array.from({ length: WAVE_BARS }, (_, index) => levels[levels.length - WAVE_BARS + index] ?? 0);
  return padded.map((level, index) => {
    const clamped = Number.isFinite(level) ? Math.min(1, Math.max(0, level)) : 0;
    const height = 4 + Math.round(clamped * 9) * 2;
    return `M${4 + index * 8} ${14 - height / 2}v${height}`;
  }).join("");
}
