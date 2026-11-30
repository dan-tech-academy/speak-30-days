// A relative path: the unit tests run under vitest, which does not resolve the "@/" alias.
import { speakingRate } from "../../lib/speaking-rate";

/**
 * The teleprompter's settings (StudioSettings on the phone, the settings column of DeskStudio): how
 * the script scrolls and how it looks while recording. This browser keeps them for later takes.
 */
export type ScrollMode = "voice" | "time";

export type TeleprompterSettings = {
  /** The text follows the voice (the default) or moves by the clock. */
  scrollMode: ScrollMode;
  /** "Scroll speed": how fast the text moves when it is not following recognised words. */
  wordsPerMinute: number;
  /** "Text size" on the phone, in pixels. */
  phoneFontSize: number;
  /** "Text size" on a large screen, in pixels. */
  deskFontSize: number;
  mirrorText: boolean;
};

export type SettingRange = { readonly initial: number; readonly min: number; readonly max: number; readonly step: number };

/** 140 words a minute, the day's target pace on the boards; 70 to 280, the half to the double of it. */
export const SCROLL_SPEED: SettingRange = { initial: 140, min: 70, max: 280, step: 10 };
/** The phone prompter's 24px, as StudioSettings draws it. */
export const PHONE_TEXT_SIZE: SettingRange = { initial: 24, min: 16, max: 36, step: 2 };
/** The large-screen prompter's 30px, as DeskStudio draws it. */
export const DESK_TEXT_SIZE: SettingRange = { initial: 30, min: 15, max: 42, step: 2 };

export const SETTINGS_KEY = "s30_teleprompter";

export const DEFAULT_SETTINGS: TeleprompterSettings = {
  scrollMode: "voice",
  wordsPerMinute: SCROLL_SPEED.initial,
  phoneFontSize: PHONE_TEXT_SIZE.initial,
  deskFontSize: DESK_TEXT_SIZE.initial,
  mirrorText: false,
};

function clamp(value: number, range: SettingRange): number {
  return Math.min(range.max, Math.max(range.min, value));
}

/** A stored number inside its range, or the setting's default when the value is not a number. */
function storedNumber(value: unknown, range: SettingRange): number {
  return typeof value === "number" && Number.isFinite(value) ? clamp(Math.round(value), range) : range.initial;
}

function storedObject(stored: string | null): Record<string, unknown> {
  if (!stored) return {};
  try {
    const parsed: unknown = JSON.parse(stored);
    return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

/** The settings saved in this browser; anything missing or malformed takes its default. */
export function readSettings(stored: string | null): TeleprompterSettings {
  const saved = storedObject(stored);
  return {
    scrollMode: saved.scrollMode === "time" ? "time" : "voice",
    wordsPerMinute: storedNumber(saved.wordsPerMinute, SCROLL_SPEED),
    phoneFontSize: storedNumber(saved.phoneFontSize, PHONE_TEXT_SIZE),
    deskFontSize: storedNumber(saved.deskFontSize, DESK_TEXT_SIZE),
    mirrorText: saved.mirrorText === true,
  };
}

/** What to store: the settings over whatever else the stored value holds. */
export function writeSettings(stored: string | null, settings: TeleprompterSettings): string {
  return JSON.stringify({ ...storedObject(stored), ...settings });
}

/** One step of a − or + button, kept inside the setting's range. */
export function stepSetting(value: number, range: SettingRange, direction: -1 | 1): number {
  return clamp(value + direction * range.step, range);
}

/** "140 wpm". */
export function speedLabel(wordsPerMinute: number): string {
  return `${wordsPerMinute} wpm`;
}

function naturalPace(language: string): number {
  const rate = speakingRate(language);
  return (rate.min + rate.max) / 2;
}

/**
 * The scroll speed in the script's own units a minute: words, syllables for Vietnamese, characters
 * for Chinese, Japanese, Korean and Thai. A word of English is the measure, so one setting reads at the
 * same pace in every script language: it is scaled by the language's natural pace against English's.
 */
export function scriptUnitsPerMinute(wordsPerMinute: number, language: string): number {
  return wordsPerMinute * naturalPace(language) / naturalPace("en");
}
