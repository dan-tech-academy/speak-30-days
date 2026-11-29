import { describe, expect, it } from "vitest";
import { buildPoints, compareMetrics, type ProgressPoint, type ProgressRow } from "./progress-summary";

function row(overrides: Partial<ProgressRow> = {}): ProgressRow {
  const metrics = {
    duration_ms: 90_000,
    rate: 120,
    rate_unit: "wpm",
    target_rate: 150,
    filler_count: 3,
    long_pauses: 2,
    script_coverage: 0.5,
  };
  return {
    id: "recording-1",
    day_number: 1,
    kind: "audio",
    duration_ms: 90_000,
    created_at: 100,
    metrics_json: JSON.stringify(metrics),
    feedback_json: JSON.stringify({ next_focus: "Speak more slowly" }),
    ...overrides,
  };
}

function point(overrides: Partial<ProgressPoint> = {}): ProgressPoint {
  return {
    day_number: 1,
    recording_id: "recording-1",
    kind: "audio",
    recorded_at: 100,
    rate: 120,
    rate_unit: "wpm",
    target_rate: 150,
    filler_count: 3,
    fillers_per_min: 2,
    long_pauses: 2,
    script_coverage: 0.5,
    duration_ms: 90_000,
    next_focus: null,
    ...overrides,
  };
}

describe("buildPoints", () => {
  it("keeps the newest row per day and sorts points by day", () => {
    const points = buildPoints([
      row({ id: "day-3-new", day_number: 3, created_at: 300 }),
      row({ id: "day-1-new", day_number: 1, created_at: 200 }),
      row({ id: "day-1-old", day_number: 1, created_at: 100 }),
    ]);

    expect(points.map(({ day_number, recording_id }) => [day_number, recording_id])).toEqual([
      [1, "day-1-new"],
      [3, "day-3-new"],
    ]);
  });

  it("skips malformed metrics and feedback JSON", () => {
    const points = buildPoints([
      row({ id: "malformed-latest", day_number: 1, created_at: 300, metrics_json: "{" }),
      row({ id: "valid-older", day_number: 1, created_at: 200 }),
      row({ day_number: 2, feedback_json: "{" }),
      row({ day_number: 3, metrics_json: "null" }),
    ]);

    expect(points).toHaveLength(2);
    expect(points.map(({ recording_id, day_number }) => [recording_id, day_number])).toEqual([
      ["valid-older", 1],
      ["recording-1", 2],
    ]);
    expect(points[1].next_focus).toBeNull();
  });

  it("calculates fillers per minute and falls back to the recording duration", () => {
    const metrics = JSON.parse(row().metrics_json) as Record<string, unknown>;
    delete metrics.duration_ms;
    const [point] = buildPoints([row({ metrics_json: JSON.stringify(metrics), duration_ms: 90_000 })]);

    expect(point.fillers_per_min).toBe(2);
    expect(point.duration_ms).toBe(90_000);
  });

  it("measures fillers per minute of speech when speaking time is known", () => {
    const metrics = { duration_ms: 90_000, speaking_ms: 60_000, rate: 120, rate_unit: "wpm", target_rate: 150, filler_count: 3, long_pauses: 2, script_coverage: 0.5 };
    const [point] = buildPoints([row({ metrics_json: JSON.stringify(metrics) })]);
    expect(point.fillers_per_min).toBe(3);
  });
});

describe("compareMetrics", () => {
  it.each([
    {
      metric: "pace" as const,
      first: { rate: 180, target_rate: 200 },
      latest: { rate: 200, target_rate: 200 },
      worse: { rate: 160, target_rate: 200 },
      same: { rate: 190, target_rate: 200 },
    },
    {
      metric: "fillers" as const,
      first: { fillers_per_min: 4 },
      latest: { fillers_per_min: 2 },
      worse: { fillers_per_min: 6 },
      same: { fillers_per_min: 4.2 },
    },
    {
      metric: "pauses" as const,
      first: { long_pauses: 4 },
      latest: { long_pauses: 1 },
      worse: { long_pauses: 7 },
      same: { long_pauses: 4 },
    },
    {
      metric: "coverage" as const,
      first: { script_coverage: 0.4 },
      latest: { script_coverage: 0.7 },
      worse: { script_coverage: 0.1 },
      same: { script_coverage: 0.42 },
    },
  ])("$metric reports better, worse and same", ({ metric, first, latest, worse, same }) => {
    const firstPoint = point(first);
    const betterPoint = point(latest);
    const worsePoint = point(worse);
    const samePoint = point(same);
    const direction = (candidate: ProgressPoint) => compareMetrics(firstPoint, candidate)[metric];

    expect(direction(betterPoint)).toBe("better");
    expect(direction(worsePoint)).toBe("worse");
    expect(direction(samePoint)).toBe("same");
  });

  it("compares pace deviation against each take's own target", () => {
    const result = compareMetrics(
      point({ rate: 110, target_rate: 100 }),
      point({ rate: 489, target_rate: 500 }),
    );
    expect(result.pace).toBe("better");
  });

  it("treats the pace threshold boundary consistently", () => {
    const first = point({ rate: 180, target_rate: 200 });
    const boundary = point({ rate: 170, target_rate: 200 });

    expect(compareMetrics(first, boundary).pace).toBe("same");
    expect(compareMetrics(boundary, first).pace).toBe("same");
  });

  it("rounds coverage differences before applying the inclusive threshold", () => {
    expect(compareMetrics(
      point({ script_coverage: 0.4 }),
      point({ script_coverage: 0.43 }),
    ).coverage).toBe("same");
    expect(compareMetrics(
      point({ script_coverage: 0.5 }),
      point({ script_coverage: 0.53 }),
    ).coverage).toBe("same");
    expect(compareMetrics(
      point({ script_coverage: 0.5 }),
      point({ script_coverage: 0.54 }),
    ).coverage).toBe("better");
  });

  it("treats filler differences at the inclusive threshold as the same", () => {
    expect(compareMetrics(
      point({ fillers_per_min: 2 }),
      point({ fillers_per_min: 1.7 }),
    ).fillers).toBe("same");
    expect(compareMetrics(
      point({ fillers_per_min: 3 }),
      point({ fillers_per_min: 2.7 }),
    ).fillers).toBe("same");
  });
});
