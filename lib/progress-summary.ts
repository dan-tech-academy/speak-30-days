export type ProgressRow = {
  id: string;
  day_number: number;
  kind: "audio" | "video";
  duration_ms: number | null;
  created_at: number;
  metrics_json: string;
  feedback_json: string | null;
};

export type ProgressPoint = {
  day_number: number;
  recording_id: string;
  kind: "audio" | "video";
  recorded_at: number;
  rate: number;
  rate_unit: "wpm" | "cpm";
  target_rate: number;
  filler_count: number;
  fillers_per_min: number;
  long_pauses: number;
  script_coverage: number;
  duration_ms: number;
  next_focus: string | null;
};

export type Direction = "better" | "worse" | "same";

type Metrics = {
  duration_ms?: unknown;
  speaking_ms?: unknown;
  rate?: unknown;
  rate_unit?: unknown;
  target_rate?: unknown;
  filler_count?: unknown;
  long_pauses?: unknown;
  script_coverage?: unknown;
};

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Fillers per minute of actual speech, to one decimal. Analyses without speaking time fall back to the
 * length of the take, and anything under a second counts as one second.
 */
export function fillersPerMinute(fillerCount: number, speakingMs: number | null, durationMs: number | null): number {
  const speechMs = speakingMs && speakingMs > 0 ? speakingMs : durationMs ?? 0;
  return Math.round(fillerCount / Math.max(speechMs, 1000) * 60_000 * 10) / 10;
}

function nextFocusFrom(value: string | null) {
  if (!value) return null;
  try {
    const focus = (JSON.parse(value) as { next_focus?: unknown } | null)?.next_focus;
    return typeof focus === "string" && focus.trim() ? focus.trim() : null;
  } catch {
    return null;
  }
}

export function buildPoints(rows: ProgressRow[]): ProgressPoint[] {
  const seenDays = new Set<number>();
  const points: ProgressPoint[] = [];

  for (const row of rows) {
    if (seenDays.has(row.day_number)) continue;

    let metrics: Metrics;
    try {
      const parsed: unknown = JSON.parse(row.metrics_json);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) continue;
      metrics = parsed as Metrics;
    } catch {
      continue;
    }

    if (
      !isNumber(metrics.rate)
      || (metrics.rate_unit !== "wpm" && metrics.rate_unit !== "cpm")
      || !isNumber(metrics.target_rate)
      || !isNumber(metrics.filler_count)
      || !isNumber(metrics.long_pauses)
      || !isNumber(metrics.script_coverage)
    ) continue;

    seenDays.add(row.day_number);
    const durationMs = isNumber(metrics.duration_ms) ? metrics.duration_ms : row.duration_ms ?? 0;
    points.push({
      day_number: row.day_number,
      recording_id: row.id,
      kind: row.kind,
      recorded_at: row.created_at,
      rate: metrics.rate,
      rate_unit: metrics.rate_unit,
      target_rate: metrics.target_rate,
      filler_count: metrics.filler_count,
      fillers_per_min: fillersPerMinute(metrics.filler_count, isNumber(metrics.speaking_ms) ? metrics.speaking_ms : null, durationMs),
      long_pauses: metrics.long_pauses,
      script_coverage: metrics.script_coverage,
      duration_ms: durationMs,
      next_focus: nextFocusFrom(row.feedback_json),
    });
  }

  return points.sort((a, b) => a.day_number - b.day_number);
}

function directionWithThreshold(
  first: number,
  latest: number,
  threshold: number,
  higherIsBetter: boolean,
): Direction {
  const difference = Math.round(Math.abs(first - latest) * 1e6) / 1e6;
  if (difference <= threshold) return "same";
  const latestIsBetter = higherIsBetter ? latest > first : latest < first;
  return latestIsBetter ? "better" : "worse";
}

export function compareMetrics(first: ProgressPoint, latest: ProgressPoint): {
  pace: Direction;
  fillers: Direction;
  pauses: Direction;
  coverage: Direction;
} {
  const firstPaceError = Math.abs(first.rate - first.target_rate) / Math.max(first.target_rate, 1);
  const latestPaceError = Math.abs(latest.rate - latest.target_rate) / Math.max(latest.target_rate, 1);
  const pace = directionWithThreshold(firstPaceError, latestPaceError, 0.05, false);

  return {
    pace,
    fillers: directionWithThreshold(first.fillers_per_min, latest.fillers_per_min, 0.3, false),
    pauses: directionWithThreshold(first.long_pauses, latest.long_pauses, 0, false),
    coverage: directionWithThreshold(first.script_coverage, latest.script_coverage, 0.03, true),
  };
}
