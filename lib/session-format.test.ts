import { describe, expect, it } from "vitest";
import { paceVerdict } from "./pace";
import {
  clockCharacters, fillerCaption, lengthNote, lengthScaleSeconds, longPauseCaption, paceGauge, paceGaugeLabel,
  paceWords, percentOf, scriptUnitsLabel, shareOf, spokenDuration, spokenRateUnit, timelineLabel, wavePath,
} from "./session-format";

describe("percentOf", () => {
  it("writes shares with at most one decimal, as the artboards do", () => {
    expect(percentOf(88, 120)).toBe("73.3%");
    expect(percentOf(90, 120)).toBe("75%");
    expect(percentOf(104, 120)).toBe("86.7%");
    expect(percentOf(44, 90)).toBe("48.9%");
    expect(percentOf(3000, 88000)).toBe("3.4%");
  });

  it("gives the same share as a number for meters", () => {
    expect(shareOf(88, 120)).toBe(73.3);
    expect(shareOf(44, 90)).toBe(48.9);
    expect(shareOf(1, 0)).toBe(0);
  });

  it("keeps the share inside the track and survives a missing whole", () => {
    expect(percentOf(150, 120)).toBe("100%");
    expect(percentOf(-5, 120)).toBe("0%");
    expect(percentOf(5, 0)).toBe("0%");
    expect(percentOf(Number.NaN, 90)).toBe("0%");
  });
});

describe("spokenDuration", () => {
  it("reads minutes and seconds", () => {
    expect(spokenDuration(88_000)).toBe("1 minute 28 seconds");
    expect(spokenDuration(90_000)).toBe("1 minute 30 seconds");
    expect(spokenDuration(120_000)).toBe("2 minutes");
    expect(spokenDuration(60_000)).toBe("1 minute");
    expect(spokenDuration(45_400)).toBe("45 seconds");
    expect(spokenDuration(1_000)).toBe("1 second");
    expect(spokenDuration(0)).toBe("0 seconds");
  });
});

describe("lengthNote", () => {
  it("says close within a tenth of the take length", () => {
    expect(lengthNote(88_000, 90)).toBe("Close to 90 seconds");
    expect(lengthNote(99_000, 90)).toBe("Close to 90 seconds");
    expect(lengthNote(57_000, 60)).toBe("Close to 60 seconds");
  });

  it("gives the gap in seconds otherwise", () => {
    expect(lengthNote(104_000, 90)).toBe("14 seconds over 90");
    expect(lengthNote(70_000, 90)).toBe("20 seconds under 90");
    expect(lengthNote(132_000, 120)).toBe("Close to 120 seconds");
    expect(lengthNote(133_000, 120)).toBe("13 seconds over 120");
  });
});

describe("lengthScaleSeconds", () => {
  it("ends the bar a third past the take length", () => {
    expect(lengthScaleSeconds(90)).toBe(120);
    expect(lengthScaleSeconds(60)).toBe(80);
    expect(lengthScaleSeconds(120)).toBe(160);
  });
});

describe("pace", () => {
  it("words the verdict", () => {
    expect(paceWords(paceVerdict(150, 140))).toBe("on target");
    expect(paceWords(paceVerdict(121, 140))).toBe("14% slow");
    expect(paceWords(paceVerdict(160, 140))).toBe("14% fast");
  });

  it("places the zone and the dot on a track from 60% to 140% of the target", () => {
    expect(paceGauge(150, 140)).toEqual({ zoneLeft: "37.5%", zoneWidth: "25%", dot: "58.9%" });
    expect(paceGauge(400, 140).dot).toBe("100%");
    expect(paceGauge(10, 140).dot).toBe("0%");
  });

  it("names the gauge", () => {
    expect(paceGaugeLabel(150, 140, paceVerdict(150, 140), spokenRateUnit("wpm", "en")))
      .toBe("150 words per minute, inside the on-target zone around 140");
    expect(paceGaugeLabel(121, 140, paceVerdict(121, 140), spokenRateUnit("wpm", "en")))
      .toBe("121 words per minute, below the on-target zone around 140");
    expect(spokenRateUnit("wpm", "vi")).toBe("syllables per minute");
    expect(spokenRateUnit("cpm", "ja")).toBe("characters per minute");
  });
});

describe("captions", () => {
  it("writes the filler rate with one decimal", () => {
    expect(fillerCaption(2.727)).toBe("Filler words, 2.7 a minute");
    expect(fillerCaption(0)).toBe("Filler words, 0.0 a minute");
  });

  it("writes the long pauses", () => {
    expect(longPauseCaption(1, 2100, " ")).toBe("Long pause, 2.1 s");
    expect(longPauseCaption(1, 2100)).toBe("Long pause, 2.1 s");
    expect(longPauseCaption(3, 2600)).toBe("Long pauses, longest 2.6 s");
    expect(longPauseCaption(0, 0)).toBe("Long pauses");
  });

  it("counts the script in its unit", () => {
    expect(scriptUnitsLabel(210, "word")).toBe("210 words");
    expect(scriptUnitsLabel(1, "word")).toBe("1 word");
    expect(scriptUnitsLabel(320, "syllable")).toBe("320 syllables");
    expect(scriptUnitsLabel(250, "char")).toBe("250 characters");
  });
});

describe("timelineLabel", () => {
  it("reads the design's sample take", () => {
    const marks = [
      { kind: "filler" as const, start_ms: 3000 },
      { kind: "filler" as const, start_ms: 16000 },
      { kind: "pause" as const, start_ms: 38000, duration_ms: 2100 },
      { kind: "filler" as const, start_ms: 52000 },
      { kind: "filler" as const, start_ms: 65000 },
    ];
    expect(timelineLabel(88_000, marks)).toBe(
      "Timeline of 1 minute 28 seconds. Filler words at 3, 16, 52 and 65 seconds. A long pause of 2.1 seconds at 38 seconds.",
    );
  });

  it("handles one filler, several pauses and a clean take", () => {
    expect(timelineLabel(60_000, [{ kind: "filler", start_ms: 4400 }])).toBe("Timeline of 1 minute. A filler word at 4 seconds.");
    expect(timelineLabel(60_000, [
      { kind: "pause", start_ms: 10_000, duration_ms: 1600 },
      { kind: "pause", start_ms: 30_000, duration_ms: 2000 },
    ])).toBe("Timeline of 1 minute. Long pauses at 10 and 30 seconds.");
    expect(timelineLabel(45_000, [])).toBe("Timeline of 45 seconds.");
  });
});

describe("clockCharacters", () => {
  it("splits a counting clock into its characters", () => {
    expect(clockCharacters(44_000)).toEqual(["0", "0", ":", "4", "4"]);
    expect(clockCharacters(299_600)).toEqual(["0", "5", ":", "0", "0"]);
  });
});

describe("wavePath", () => {
  it("draws 30 strokes, silent ones 4 tall and loud ones 22 tall, newest on the right", () => {
    const silent = wavePath([]);
    expect(silent.startsWith("M4 12v4M12 12v4")).toBe(true);
    expect(silent.match(/M/g)).toHaveLength(30);
    const loud = wavePath([1]);
    expect(loud.endsWith("M236 3v22")).toBe(true);
    expect(loud.startsWith("M4 12v4")).toBe(true);
  });

  it("keeps only the newest 30 levels and clamps them", () => {
    const levels = Array.from({ length: 40 }, (_, index) => (index === 10 ? 5 : 0.5));
    const path = wavePath(levels);
    expect(path.match(/M/g)).toHaveLength(30);
    expect(path.startsWith("M4 3v22")).toBe(true);
    expect(path).toContain("M12 7v14");
  });
});
