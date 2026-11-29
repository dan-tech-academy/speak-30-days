import { describe, expect, it, vi } from "vitest";

vi.mock("./server", () => ({ anthropicKey: () => null, appEnv: () => ({}) }));

import { feedbackSpec } from "./claude";
import type { SpeechMetrics } from "./speech-metrics";

const metrics: SpeechMetrics = {
  duration_ms: 0,
  speaking_ms: 0,
  rate: 0,
  rate_unit: "wpm",
  target_rate: 0,
  natural_rate: { min: 133, max: 153 },
  fillers: [],
  filler_count: 0,
  long_pauses: 0,
  longest_pause_ms: 0,
  script_coverage: 0,
  extra_words: [],
  word_count: 0,
};

describe("feedback wire schema", () => {
  it("uses no unsupported array length constraints", () => {
    const schema = feedbackSpec({
      language: "English",
      day: { day_number: 1, title: "Day one", goal: "Practice" },
      script: "Practice speaking.",
      transcript: "Practice speaking.",
      words: [],
      metrics,
    }).input_schema;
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
    expect(unsupported).toEqual([]);

    const properties = (schema as { properties: Record<string, { description?: string }> }).properties;
    expect(properties.strengths.description).toBe("2 or 3 items");
    expect(properties.improvements.description).toBe("exactly 3 items");
  });
});
