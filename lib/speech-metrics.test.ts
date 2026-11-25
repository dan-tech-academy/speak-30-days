import { describe, expect, it } from "vitest";
import { annotateTranscript, computeMetrics, wordsFromWhisper } from "./speech-metrics";
import { feedbackSchema } from "./schemas";
import type { Word } from "./speech-metrics";

const words = (texts: string[], spacing = 400): Word[] =>
  texts.map((text, index) => ({ text, start_ms: index * spacing, end_ms: (index + 1) * spacing }));

describe("speech metrics", () => {
  it("converts Whisper seconds to word timestamps and drops empty tokens", () => {
    expect(wordsFromWhisper({ segments: [{ words: [
      { word: " hi", start: 0.1, end: 0.5 }, { word: " ", start: 0.5, end: 0.6 },
    ] }] })).toEqual([{ text: " hi", start_ms: 100, end_ms: 500 }]);
  });

  it("measures 150 evenly paced words per minute", () => {
    const metrics = computeMetrics({ words: words(Array(150).fill("word")), script: "word ".repeat(150), language: "en", durationMs: 60_000 });
    expect(metrics.rate).toBe(150);
    expect(metrics.rate_unit).toBe("wpm");
  });

  it("uses character rates for Japanese", () => {
    const metrics = computeMetrics({ words: [{ text: "こんにちは", start_ms: 0, end_ms: 60_000 }], script: "こんにちは", language: "ja-JP", durationMs: 60_000 });
    expect(metrics.rate_unit).toBe("cpm");
    expect(metrics.rate).toBe(5);
    expect(metrics.script_coverage).toBe(1);
  });

  it("keeps Hindi combining marks and English contractions within word units", () => {
    const hindi = computeMetrics({
      words: [{ text: "नमस्ते", start_ms: 0, end_ms: 30_000 }, { text: "दुनिया", start_ms: 30_000, end_ms: 60_000 }],
      script: "नमस्ते दुनिया",
      language: "hi",
      durationMs: 60_000,
    });
    expect(hindi.rate).toBe(2);
    expect(hindi.script_coverage).toBe(1);

    const contraction = computeMetrics({
      words: [{ text: "don't", start_ms: 0, end_ms: 30_000 }, { text: "stop", start_ms: 30_000, end_ms: 60_000 }],
      script: "don't stop",
      language: "en",
      durationMs: 60_000,
    });
    expect(contraction.rate).toBe(2);
    expect(contraction.script_coverage).toBe(1);
  });

  it("matches contractions across apostrophe styles", () => {
    const metrics = computeMetrics({ words: words(["don't", "stop"]), script: "Don’t stop", language: "en", durationMs: 60_000 });
    expect(metrics.script_coverage).toBe(1);
    expect(metrics.extra_words).toEqual([]);
  });

  it("counts um and ừm but keeps à when it is in the script", () => {
    const metrics = computeMetrics({ words: words(["um", "ừm", "à"]), script: "à", language: "vi", durationMs: 1200 });
    expect(metrics.fillers.map((filler) => filler.text)).toEqual(["um", "ừm"]);
  });

  it("counts only filler occurrences that are not aligned to the script", () => {
    const metrics = computeMetrics({
      words: words(["um", "if", "you", "feel", "an", "um", "coming", "let", "it", "go", "um"]),
      script: "If you feel an um coming let it go",
      language: "en",
      durationMs: 4400,
    });
    expect(metrics.fillers).toEqual([
      { text: "um", start_ms: 0 },
      { text: "um", start_ms: 4000 },
    ]);
    expect(metrics.filler_count).toBe(2);
  });

  it("counts repeated fillers when only one occurrence aligns with the script", () => {
    const metrics = computeMetrics({
      words: words(["um", "alpha", "um", "beta", "um", "gamma", "um", "delta", "um"]),
      script: "um",
      language: "en",
      durationMs: 3600,
    });
    expect(metrics.filler_count).toBeGreaterThanOrEqual(4);
  });

  it("does not count an extra English article as a filler", () => {
    const metrics = computeMetrics({ words: words(["hello", "a", "world"]), script: "hello world", language: "en", durationMs: 1200 });
    expect(metrics.filler_count).toBe(0);
    expect(metrics.extra_words).toContain("a");
  });

  it("does not count Spanish a as a filler", () => {
    const metrics = computeMetrics({ words: words(["a"]), script: "hola", language: "es", durationMs: 400 });
    expect(metrics.filler_count).toBe(0);
    expect(metrics.extra_words).toContain("a");
  });

  it("counts long pauses and their maximum", () => {
    const metrics = computeMetrics({
      words: [{ text: "one", start_ms: 0, end_ms: 500 }, { text: "two", start_ms: 2100, end_ms: 2500 }, { text: "three", start_ms: 5500, end_ms: 6000 }],
      script: "one two three", language: "en", durationMs: 6000,
    });
    expect(metrics.long_pauses).toBe(2);
    expect(metrics.longest_pause_ms).toBe(3000);
  });

  it("computes coverage and extras ignoring case and punctuation", () => {
    const exact = computeMetrics({ words: words(["Hello,", "WORLD!"]), script: "hello world", language: "en", durationMs: 800 });
    expect(exact.script_coverage).toBe(1);
    const half = computeMetrics({ words: words(["hello"]), script: "hello world", language: "en", durationMs: 400 });
    expect(half.script_coverage).toBe(0.5);
    const extra = computeMetrics({ words: words(["hello", "world", "aside"]), script: "hello world", language: "en", durationMs: 1200 });
    expect(extra.extra_words).toContain("aside");
  });

  it("inserts pause annotations", () => {
    expect(annotateTranscript([{ text: "hello", start_ms: 0, end_ms: 500 }, { text: "world", start_ms: 2900, end_ms: 3200 }]))
      .toBe("hello [pause 2.4s] world");
  });

  it("requires exactly three improvements", () => {
    expect(feedbackSchema.safeParse({ summary: "", strengths: ["a", "b"], improvements: [{ title: "", detail: "", drill: "" }, { title: "", detail: "", drill: "" }], next_focus: "" }).success).toBe(false);
  });
});
