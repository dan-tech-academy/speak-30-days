import { describe, expect, it } from "vitest";
import {
  formatBytes, formatCountdown, formatDateTime, formatDuration, formatHour, formatLongDate, formatShortDate,
  languageName, msUntilLocalMidnight, rateUnitLabel, withLabel,
} from "./format";

const TZ = "Asia/Ho_Chi_Minh";

describe("the design's formats", () => {
  it("writes take lengths and timeline positions as mm:ss", () => {
    expect(formatDuration(91_000)).toBe("01:31");
    expect(formatDuration(88_000)).toBe("01:28");
    expect(formatDuration(3_000)).toBe("00:03");
    expect(formatDuration(65_400)).toBe("01:05");
    expect(formatDuration(null)).toBe("–");
  });

  it("writes dates and times in the user's time zone", () => {
    const take = Date.parse("2026-11-28T20:14:00+07:00");
    expect(formatDateTime(take, TZ)).toBe("Nov 28, 8:14 PM");
    expect(formatShortDate(take, TZ)).toBe("Nov 28");
    expect(formatShortDate(take, "UTC")).toBe("Nov 28");
    expect(formatShortDate(Date.parse("2026-11-28T23:30:00+07:00"), "UTC")).toBe("Nov 28");
    expect(formatShortDate(Date.parse("2026-11-29T05:30:00+07:00"), "UTC")).toBe("Nov 28");
    expect(formatLongDate(Date.parse("2026-12-29T12:00:00+07:00"), TZ)).toBe("Dec 29, 2026");
  });

  it("writes the reminder hour as a clock time", () => {
    expect(formatHour(20)).toBe("8:00 PM");
    expect(formatHour(7)).toBe("7:00 AM");
    expect(formatHour(12)).toBe("12:00 PM");
    expect(formatHour(0)).toBe("12:00 AM");
    expect(formatHour(22)).toBe("10:00 PM");
  });

  it("counts down to midnight in hours and minutes", () => {
    const sixFortyEight = new Date("2026-11-29T18:48:00+07:00");
    const left = msUntilLocalMidnight(TZ, sixFortyEight);
    expect(left).toBe((5 * 60 + 12) * 60_000);
    expect(formatCountdown(left)).toBe("5 h 12 min");
    expect(formatCountdown(12 * 60_000)).toBe("12 min");
    expect(formatCountdown(5_000)).toBe("1 min");
  });

  it("writes storage as the design does", () => {
    expect(formatBytes(312 * 1024 * 1024)).toBe("312 MB");
    expect(formatBytes(53_687_091_200)).toBe("50 GB");
    expect(formatBytes(1_073_741_824)).toBe("1 GB");
  });

  it("names languages and rate units in English", () => {
    expect(languageName("en")).toBe("English");
    expect(languageName("vi")).toBe("Vietnamese");
    expect(languageName("ja")).toBe("Japanese");
    expect(rateUnitLabel("wpm", "en")).toBe("wpm");
    expect(rateUnitLabel("wpm", "vi-VN")).toBe("syllables/min");
    expect(rateUnitLabel("cpm", "ja")).toBe("chars/min");
  });

  it("places a stored sentence after a label", () => {
    expect(withLabel("Coach", "Hold a full beat after your opening line.")).toBe("Coach: hold a full beat after your opening line.");
    expect(withLabel("Today's skill", "Build the tension in the first 15 seconds.")).toBe("Today's skill: build the tension in the first 15 seconds.");
    expect(withLabel("Tomorrow", "Take a breath before every number instead of saying “um”."))
      .toBe("Tomorrow: take a breath before every number instead of saying “um”.");
    expect(withLabel("Coach", "I would slow down.")).toBe("Coach: I would slow down.");
    expect(withLabel("Coach", "AI fillers are rare.")).toBe("Coach: AI fillers are rare.");
  });
});
