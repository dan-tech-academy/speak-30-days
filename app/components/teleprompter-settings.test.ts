import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  DESK_TEXT_SIZE,
  PHONE_TEXT_SIZE,
  SCROLL_SPEED,
  readSettings,
  scriptUnitsPerMinute,
  speedLabel,
  stepSetting,
  writeSettings,
} from "./teleprompter-settings";

describe("teleprompter settings", () => {
  it("starts at the boards' values", () => {
    expect(readSettings(null)).toEqual({
      scrollMode: "voice",
      wordsPerMinute: 140,
      phoneFontSize: 24,
      deskFontSize: 30,
      mirrorText: false,
    });
    expect(speedLabel(DEFAULT_SETTINGS.wordsPerMinute)).toBe("140 wpm");
  });

  it("reads back what was saved", () => {
    const stored = writeSettings(null, { scrollMode: "time", wordsPerMinute: 160, phoneFontSize: 28, deskFontSize: 34, mirrorText: true });
    expect(readSettings(stored)).toEqual({ scrollMode: "time", wordsPerMinute: 160, phoneFontSize: 28, deskFontSize: 34, mirrorText: true });
  });

  it("keeps a setting saved before the speed and the phone size existed", () => {
    expect(readSettings(JSON.stringify({ scrollMode: "time", mirrorText: true, deskFontSize: 36 }))).toEqual({
      ...DEFAULT_SETTINGS,
      scrollMode: "time",
      mirrorText: true,
      deskFontSize: 36,
    });
  });

  it("drops malformed values and keeps numbers inside their ranges", () => {
    expect(readSettings("not json")).toEqual(DEFAULT_SETTINGS);
    expect(readSettings("[1,2]")).toEqual(DEFAULT_SETTINGS);
    expect(readSettings(JSON.stringify({ scrollMode: "fast", mirrorText: "yes", wordsPerMinute: "150", deskFontSize: null }))).toEqual(DEFAULT_SETTINGS);
    expect(readSettings(JSON.stringify({ wordsPerMinute: 1000, phoneFontSize: 2, deskFontSize: Number.MAX_VALUE }))).toEqual({
      ...DEFAULT_SETTINGS,
      wordsPerMinute: SCROLL_SPEED.max,
      phoneFontSize: PHONE_TEXT_SIZE.min,
      deskFontSize: DESK_TEXT_SIZE.max,
    });
  });

  it("keeps other stored keys when it saves", () => {
    const stored = writeSettings(JSON.stringify({ other: 1, mirrorText: true }), DEFAULT_SETTINGS);
    expect(JSON.parse(stored)).toEqual({ other: 1, ...DEFAULT_SETTINGS });
  });

  it("steps inside each range", () => {
    expect(stepSetting(140, SCROLL_SPEED, 1)).toBe(150);
    expect(stepSetting(140, SCROLL_SPEED, -1)).toBe(130);
    expect(stepSetting(SCROLL_SPEED.max, SCROLL_SPEED, 1)).toBe(SCROLL_SPEED.max);
    expect(stepSetting(SCROLL_SPEED.min, SCROLL_SPEED, -1)).toBe(SCROLL_SPEED.min);
    expect(stepSetting(24, PHONE_TEXT_SIZE, 1)).toBe(26);
    expect(stepSetting(16, DESK_TEXT_SIZE, -1)).toBe(15);
  });

  it("reads English at the set number of words a minute", () => {
    expect(scriptUnitsPerMinute(140, "en")).toBe(140);
    expect(scriptUnitsPerMinute(140, "en-GB")).toBe(140);
  });

  it("scales the speed to the natural pace of other script languages", () => {
    // Vietnamese is counted in syllables and Japanese in characters, both faster than English words.
    expect(scriptUnitsPerMinute(140, "vi")).toBeGreaterThan(140);
    expect(scriptUnitsPerMinute(140, "ja")).toBeGreaterThan(scriptUnitsPerMinute(140, "vi"));
    expect(scriptUnitsPerMinute(280, "ja")).toBeCloseTo(2 * scriptUnitsPerMinute(140, "ja"));
  });
});
