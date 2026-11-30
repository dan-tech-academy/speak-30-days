import { describe, expect, it } from "vitest";
import { coachNote, parseStoredFeedback, takeFeedback, type FeedbackRecord } from "./feedback-view";

const metrics = {
  duration_ms: 88_000,
  speaking_ms: 88_000,
  rate: 150,
  rate_unit: "wpm",
  target_rate: 140,
  natural_rate: { min: 133, max: 153 },
  fillers: [{ text: "um", start_ms: 3000 }, { text: "uh", start_ms: 16_000 }],
  filler_count: 2,
  pauses: [{ start_ms: 38_000, duration_ms: 2100 }],
  long_pauses: 1,
  longest_pause_ms: 2100,
  script_coverage: 0.94,
  extra_words: [],
  word_count: 6,
};

const coach = {
  summary: "You tell the story in pictures.",
  strengths: ["a", "b"],
  improvements: [
    { title: "“Um” before numbers", detail: "Three of four fillers fall right before a number.", drill: "Underline every number." },
    { title: "A pause", detail: "You stopped.", drill: "Read on." },
    { title: "Closing line", detail: "Skipped.", drill: "Read it twice." },
  ],
  next_focus: "Take a breath before every number.",
  moments: [{ kind: "filler", at_ms: 3000, label: "“um” before “forty”" }, { kind: "pause", at_ms: 38_000, label: "2.1 s pause after “the ceiling fan”" }],
};

const transcript = {
  text: "",
  words: [
    { text: "of", start_ms: 2600, end_ms: 2900 },
    { text: "um", start_ms: 3000, end_ms: 3300 },
    { text: "forty", start_ms: 3400, end_ms: 3700 },
    { text: "fan.", start_ms: 37_700, end_ms: 38_000 },
    { text: "Someone", start_ms: 40_100, end_ms: 40_400 },
  ],
};

const record = (overrides: Partial<FeedbackRecord> = {}): FeedbackRecord => ({
  status: "ready",
  metrics_json: JSON.stringify(metrics),
  feedback_json: JSON.stringify(coach),
  transcript_json: JSON.stringify(transcript),
  error: null,
  ...overrides,
});

describe("the Feedback step", () => {
  it("shows nothing yet, progress or a failure", () => {
    expect(takeFeedback(null, 88_000)).toEqual({ status: "none" });
    expect(takeFeedback(record({ status: "processing" }), 88_000)).toEqual({ status: "processing" });
    expect(takeFeedback(record({ status: "failed", error: "no_speech" }), 88_000)).toEqual({ status: "failed", error: "no_speech" });
    expect(takeFeedback(record({ metrics_json: "{}" }), 88_000)).toEqual({ status: "failed", error: null });
  });

  it("gives the summary, tomorrow's tip, stats, labelled marks and transcript", () => {
    const view = takeFeedback(record(), 88_000);
    if (view.status !== "ready") throw new Error("expected a ready result");
    expect(view.coach).toEqual({ summary: coach.summary, tip: coach.next_focus, improvements: coach.improvements });
    expect(view.duration_ms).toBe(88_000);
    expect(view.stats).toEqual({
      rate: 150, rate_unit: "wpm", target_rate: 140, pace: { kind: "on_target", percent: 7 },
      fillers: 2, fillers_per_minute: 1.4, long_pauses: 1, longest_pause_ms: 2100, on_script: 94,
    });
    expect(view.marks).toEqual([
      { kind: "filler", start_ms: 3000, text: "um", label: "“um” before “forty”" },
      { kind: "filler", start_ms: 16_000, text: "uh", label: "“uh”" },
      { kind: "pause", start_ms: 38_000, duration_ms: 2100, label: "2.1 s pause after “the ceiling fan”" },
    ]);
    expect(view.transcript).toEqual([
      { kind: "text", text: "of" },
      { kind: "filler", text: "um" },
      { kind: "text", text: "forty" },
      { kind: "pause", duration_ms: 34_000 },
      { kind: "text", text: "fan." },
      { kind: "pause", duration_ms: 2100 },
      { kind: "text", text: "Someone" },
    ]);
  });

  it("keeps the measurements when the coach could not write", () => {
    const view = takeFeedback(record({ feedback_json: null, error: "coach_unavailable" }), 88_000);
    if (view.status !== "ready") throw new Error("expected a ready result");
    expect(view.coach).toBeNull();
    expect(view.error).toBe("coach_unavailable");
    expect(view.marks.map((mark) => mark.label)).toEqual(["“um”", "“uh”", "2.1 s pause"]);
  });

  it("reads the coach's note for the next take", () => {
    expect(coachNote(JSON.stringify(coach))).toBe("Take a breath before every number.");
    expect(coachNote(JSON.stringify({ ...coach, next_focus: "" }))).toBeNull();
    expect(coachNote("not json")).toBeNull();
    expect(parseStoredFeedback(JSON.stringify({ ...coach, moments: [{ kind: "other", at_ms: 1, label: "x" }] }))?.moments).toEqual([]);
  });
});
