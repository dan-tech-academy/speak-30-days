import { describe, expect, it } from "vitest";
import { planEdit } from "./edit-plan";

const base = {
  durationMs: 10_000,
  silences: [] as [number, number][],
  script: "",
  language: "vi",
  options: { denoise: false, cut_silence: false, cut_fillers: true },
};

describe("planEdit", () => {
  it("keeps Vietnamese filler-shaped words that occur in the script", () => {
    const plan = planEdit({ ...base, words: [{ text: "à,", start_ms: 0, end_ms: 10_000 }], script: "À, mình bắt đầu." });
    expect(plan.removed).toEqual([]);
    expect(plan.segments).toEqual([[0, 10_000]]);
  });

  it("does not cut the English article a as a filler", () => {
    const article = { text: "a", start_ms: 1000, end_ms: 2000 };
    const plan = planEdit({
      ...base,
      language: "en",
      silences: [[0, 10_000]],
      words: [article],
      script: "Tell the story.",
    });
    expect(plan.removed.some((cut) =>
      cut.start_ms < article.end_ms && cut.end_ms > article.start_ms)).toBe(false);
  });

  it("does not cut Spanish a as a filler", () => {
    const article = { text: "a", start_ms: 1000, end_ms: 2000 };
    const plan = planEdit({
      ...base,
      language: "es",
      silences: [[0, 10_000]],
      words: [article],
    });
    expect(plan.removed.some((cut) =>
      cut.start_ms < article.end_ms && cut.end_ms > article.start_ms)).toBe(false);
  });

  it("cuts Vietnamese a as a filler when it is not in the script", () => {
    const filler = { text: "a", start_ms: 1000, end_ms: 2000 };
    const plan = planEdit({
      ...base,
      silences: [[0, 10_000]],
      words: [filler],
    });
    expect(plan.removed.some((cut) =>
      cut.reason === "filler" && cut.start_ms < filler.end_ms && cut.end_ms > filler.start_ms)).toBe(true);
  });

  it("cuts an unaligned voiced gap between words", () => {
    const plan = planEdit({
      ...base,
      words: [
        { text: "hello", start_ms: 1000, end_ms: 1500 },
        { text: "world", start_ms: 2000, end_ms: 2600 },
      ],
    });
    expect(plan.removed.some((item) => item.reason === "filler" && item.end_ms - item.start_ms >= 250)).toBe(true);
  });

  it("shortens a long pause to 300ms", () => {
    const plan = planEdit({
      ...base,
      durationMs: 8000,
      silences: [[3000, 5000]],
      words: [{ text: "hello", start_ms: 500, end_ms: 2500 }, { text: "world", start_ms: 5500, end_ms: 7000 }],
      options: { ...base.options, cut_silence: true, cut_fillers: false },
    });
    expect(plan.segments[0][1] - 3000 + 5000 - plan.segments[1][0]).toBe(300);
  });

  it("pads, merges short gaps, and drops tiny segments", () => {
    const plan = planEdit({
      ...base,
      durationMs: 5000,
      silences: [[2000, 2200], [3000, 4000]],
      words: [{ text: "hello", start_ms: 800, end_ms: 1000 }],
      options: { ...base.options, cut_silence: true, cut_fillers: false },
    });
    expect(plan.segments.some(([start, end]) => end - start < 120)).toBe(false);
    expect(plan.segments.length).toBeLessThan(3);
  });

  it("falls back to silence-only cuts when the transcript is empty", () => {
    const plan = planEdit({
      ...base,
      durationMs: 10_000,
      silences: [[3000, 5000]],
      words: [],
      options: { ...base.options, cut_silence: true },
    });
    expect(plan.fallback).toBe(true);
    expect(plan.segments.length).toBe(2);
  });

  it("keeps the full range for denoise-only", () => {
    const plan = planEdit({
      ...base,
      words: [],
      options: { denoise: true, cut_silence: false, cut_fillers: false },
    });
    expect(plan.segments).toEqual([[0, 10_000]]);
    expect(plan.fallback).toBe(false);
  });

  it("caps kept segments at 400 by merging the smallest gaps", () => {
    const silences = Array.from({ length: 450 }, (_, index) => [index * 1000 + 100, index * 1000 + 900] as [number, number]);
    const plan = planEdit({
      ...base,
      durationMs: 500_000,
      silences,
      words: [{ text: "hello", start_ms: 1, end_ms: 9999 }],
      options: { ...base.options, cut_silence: true, cut_fillers: false },
    });
    expect(plan.segments.length).toBeLessThanOrEqual(400);
  });
});
