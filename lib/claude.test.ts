import { describe, expect, it, vi } from "vitest";

vi.mock("./server", () => ({ anthropicKey: () => null, appEnv: () => ({}) }));

import { feedbackSpec, journeySpec } from "./claude";
import type { SpeechMetrics, Word } from "./speech-metrics";

const metrics: SpeechMetrics = {
  duration_ms: 0,
  speaking_ms: 0,
  rate: 0,
  rate_unit: "wpm",
  target_rate: 0,
  natural_rate: { min: 133, max: 153 },
  fillers: [],
  filler_count: 0,
  pauses: [],
  long_pauses: 0,
  longest_pause_ms: 0,
  script_coverage: 0,
  extra_words: [],
  word_count: 0,
};

function unsupportedConstraints(schema: unknown): string[] {
  const unsupported: string[] = [];
  const visit = (value: unknown, path: string) => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, `${path}[${index}]`));
      return;
    }
    if (value === null || typeof value !== "object") return;
    const record = value as Record<string, unknown>;
    if (typeof record.minItems === "number" && record.minItems > 1) unsupported.push(`${path}.minItems`);
    if ("maxItems" in record) unsupported.push(`${path}.maxItems`);
    Object.entries(record).forEach(([key, item]) => visit(item, `${path}.${key}`));
  };
  visit(schema, "input_schema");
  return unsupported;
}

const words = (texts: string[], start = 0, spacing = 400): Word[] =>
  texts.map((text, index) => ({ text, start_ms: start + index * spacing, end_ms: start + index * spacing + 300 }));

describe("feedback wire schema", () => {
  it("uses no unsupported array length constraints", () => {
    const schema = feedbackSpec({
      day: { day_number: 1, title: "Day one", goal: "Practice" },
      takeSeconds: 90,
      script: "Practice speaking.",
      transcript: "Practice speaking.",
      words: [],
      metrics,
    }).input_schema;
    expect(unsupportedConstraints(schema)).toEqual([]);
    const properties = (schema as { properties: Record<string, { description?: string }> }).properties;
    expect(properties.strengths.description).toBe("2 or 3 items");
    expect(properties.improvements.description).toBe("exactly 3 items");
    expect(properties.moments.description).toBe("exactly 0 items, one label per mark in order");
  });

  it("asks for one moment label per filler and long pause, in time order, in English", () => {
    const transcriptWords = [
      ...words(["I", "stood", "in", "front", "of", "um", "forty", "developers"]),
      ...words(["the", "fan."], 3200),
      ...words(["Someone", "asked"], 6000),
    ];
    const spec = feedbackSpec({
      day: { day_number: 9, title: "The demo", goal: "Build the tension." },
      takeSeconds: 60,
      script: "I stood in front of forty developers the fan. Someone asked",
      transcript: "",
      words: transcriptWords,
      metrics: {
        ...metrics,
        fillers: [{ text: "um", start_ms: 2000 }],
        pauses: [{ start_ms: 3900, duration_ms: 2100 }],
      },
    });
    expect(spec.user).toContain("Take length: 60 seconds");
    expect(spec.user).toContain("Marks:\n1. 00:02 filler “um”, after “stood in front of”, before “forty developers the fan.”\n"
      + "2. 00:04 2.1 s pause, after “forty developers the fan.”, before “Someone asked”\n");
    expect(spec.user).not.toContain("Feedback language");
    expect(spec.system).toContain("Write every field in English");
    const review = spec.review!;
    const base = { summary: "s", strengths: ["a", "b"], improvements: [], next_focus: "n" };
    expect(review({ ...base, moments: ["one", "two"] })).toBeNull();
    expect(review({ ...base, moments: ["one"] })).toMatchObject({ distance: 1 });
  });
});

describe("journey wire schema", () => {
  it("asks for a name, one title per week and every day, sized to the journey", () => {
    const spec = journeySpec({ display_name: "Dan" }, {
      goals: ["personal_brand", "speak_up_in_meetings"],
      focus: "Explaining code on camera without sounding like a tutorial.",
      language: "en",
      days: 60,
      take_seconds: 120,
    });
    expect(unsupportedConstraints(spec.input_schema)).toEqual([]);
    const properties = (spec.input_schema as { properties: Record<string, { description?: string }> }).properties;
    expect(properties.weeks.description).toBe("exactly 8 items, one per week in order");
    expect(properties.days.description).toBe("exactly 60 items, day_number 1 to 60 in order");
    expect(spec.user).toContain("Goals: Build a personal brand; Speak up in meetings");
    expect(spec.user).toContain("Focus: Explaining code on camera without sounding like a tutorial.");
    expect(spec.user).toContain("Take length: 120 seconds");
    expect(spec.user).toContain("week 7: days 43-49; week 8: days 50-60");
  });

  it("checks the outline against the journey's length", () => {
    const spec = journeySpec({}, { goals: [], focus: "", language: "en", days: 30, take_seconds: 90 });
    const outline = {
      name: "Explain code on camera",
      weeks: [{ title: "Introduce yourself" }, { title: "Tell a story" }, { title: "Take a stand" }, { title: "Persuade and look back" }],
      days: Array.from({ length: 30 }, (_, index) => ({ day_number: index + 1, title: `Day ${index + 1}`, goal: "Skill." })),
    };
    expect(spec.schema.safeParse(outline).success).toBe(true);
    expect(spec.schema.safeParse({ ...outline, weeks: outline.weeks.slice(0, 3) }).success).toBe(false);
    expect(spec.user).toContain("Goals: none");
    expect(spec.user).toContain("Focus: none");
  });
});
