import { describe, expect, it } from "vitest";
import {
  annotateTranscript, computeMetrics, fallbackMomentLabel, markContext, pairMomentLabels, parseStoredMetrics,
  timelineMarks, transcriptPieces, wordsFromWhisper,
} from "./speech-metrics";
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
    expect(metrics.filler_count).toBe(4);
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
    expect(feedbackSchema.safeParse({ summary: "", strengths: ["a", "b"], improvements: [{ title: "", detail: "", drill: "" }, { title: "", detail: "", drill: "" }], next_focus: "", moments: [] }).success).toBe(false);
  });
});

describe("pause positions and the take length", () => {
  const timed: Word[] = [
    { text: "one", start_ms: 0, end_ms: 500 },
    { text: "two", start_ms: 2100, end_ms: 2500 },
    { text: "three", start_ms: 3000, end_ms: 3400 },
    { text: "four", start_ms: 6400, end_ms: 6800 },
  ];

  it("stores where every long pause starts and how long it lasts", () => {
    const metrics = computeMetrics({ words: timed, script: "one two three four", language: "en", durationMs: 7000 });
    expect(metrics.pauses).toEqual([{ start_ms: 500, duration_ms: 1600 }, { start_ms: 3400, duration_ms: 3000 }]);
    expect(metrics.long_pauses).toBe(2);
    expect(metrics.longest_pause_ms).toBe(3000);
  });

  it("sets the pace target from the journey's take length", () => {
    const script = "word ".repeat(210);
    const ninety = computeMetrics({ words: timed, script, language: "en", durationMs: 7000 });
    const sixty = computeMetrics({ words: timed, script, language: "en", durationMs: 7000, takeSeconds: 60 });
    const twoMinutes = computeMetrics({ words: timed, script, language: "en", durationMs: 7000, takeSeconds: 120 });
    expect(ninety.target_rate).toBe(140);
    expect(sixty.target_rate).toBe(210);
    expect(twoMinutes.target_rate).toBe(105);
  });
});

describe("the marked timeline", () => {
  const spoken: Word[] = [
    { text: "Two", start_ms: 0, end_ms: 300 },
    { text: "years", start_ms: 400, end_ms: 900 },
    { text: "um", start_ms: 1000, end_ms: 1300 },
    { text: "forty", start_ms: 1400, end_ms: 1700 },
    { text: "fan.", start_ms: 1800, end_ms: 2000 },
    { text: "Someone", start_ms: 4100, end_ms: 4400 },
    { text: "uh", start_ms: 4500, end_ms: 4700 },
    { text: "twelve", start_ms: 4800, end_ms: 5100 },
  ];
  const fillers = [{ text: "um", start_ms: 1000 }, { text: "uh", start_ms: 4500 }];
  const pauses = [{ start_ms: 2000, duration_ms: 2100 }];

  it("orders fillers and pauses by time and finds pauses of older analyses in the words", () => {
    expect(timelineMarks({ fillers, pauses })).toEqual([
      { kind: "filler", start_ms: 1000, text: "um" },
      { kind: "pause", start_ms: 2000, duration_ms: 2100 },
      { kind: "filler", start_ms: 4500, text: "uh" },
    ]);
    expect(timelineMarks({ fillers, pauses: null }, spoken)).toEqual(timelineMarks({ fillers, pauses }));
    expect(timelineMarks({ fillers: [], pauses: [] }, spoken)).toEqual([]);
  });

  it("pairs the coach's labels with the marks in order and falls back to plain names", () => {
    const marks = timelineMarks({ fillers, pauses });
    expect(pairMomentLabels(marks, ["“um” before “forty”", "2.1 s pause after “fan”"])).toEqual([
      { kind: "filler", at_ms: 1000, label: "“um” before “forty”" },
      { kind: "pause", at_ms: 2000, label: "2.1 s pause after “fan”" },
    ]);
    expect(pairMomentLabels(marks, ["", "  "])).toEqual([]);
    expect(marks.map(fallbackMomentLabel)).toEqual(["“um”", "2.1 s pause", "“uh”"]);
  });

  it("gives the coach the words around each mark", () => {
    const [filler, pause] = timelineMarks({ fillers, pauses });
    expect(markContext(spoken, filler, 2)).toEqual({ before: "Two years", after: "forty fan." });
    expect(markContext(spoken, pause, 2)).toEqual({ before: "forty fan.", after: "Someone uh" });
    expect(markContext(spoken, { kind: "filler", start_ms: 999, text: "um" })).toEqual({ before: "", after: "" });
  });

  it("marks counted fillers and long pauses inside the transcript", () => {
    expect(transcriptPieces(spoken, fillers)).toEqual([
      { kind: "text", text: "Two years" },
      { kind: "filler", text: "um" },
      { kind: "text", text: "forty fan." },
      { kind: "pause", duration_ms: 2100 },
      { kind: "text", text: "Someone" },
      { kind: "filler", text: "uh" },
      { kind: "text", text: "twelve" },
    ]);
    expect(transcriptPieces(spoken, [])[0]).toEqual({ kind: "text", text: "Two years um forty fan." });
  });

  it("reads stored metrics back and refuses malformed ones", () => {
    const stored = computeMetrics({ words: spoken, script: "Two years forty fan. Someone twelve", language: "en", durationMs: 8000 });
    const parsed = parseStoredMetrics(JSON.stringify(stored));
    expect(parsed).toMatchObject({ rate: stored.rate, filler_count: 2, pauses, duration_ms: 8000 });
    const older = { ...stored, pauses: undefined };
    expect(parseStoredMetrics(JSON.stringify(older))?.pauses).toBeNull();
    expect(parseStoredMetrics(JSON.stringify({ ...stored, rate: "fast" }))).toBeNull();
    expect(parseStoredMetrics("{")).toBeNull();
    expect(parseStoredMetrics(null)).toBeNull();
    expect(parseStoredMetrics(JSON.stringify({ ...stored, fillers: [{ text: 1 }, { text: "um", start_ms: 5 }] }))?.fillers).toEqual([{ text: "um", start_ms: 5 }]);
  });
});
