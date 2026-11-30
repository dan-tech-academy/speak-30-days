/**
 * Geometry of the six journey charts (Progress and the large-screen Journeys page), ported from the
 * canvas scripts that drew the artboards (preview/journey_charts.py and preview/smooth_path.py), so
 * that every SVG number matches the artboards. The numbers are written as Python wrote them: its
 * `:g` and `.2f` formats and `round(x, 2)` are reproduced exactly, ties included.
 *
 * Rules (owner, 2026-11-30): the x axis covers the days recorded so far; its ticks are the first day,
 * floor((N + 1) / 2) and the last day; a day's value is its latest take; a line is one Catmull-Rom
 * curve through every daily value; bars are 14 wide with rounded tops; the target track is drawn
 * before the marks; a target label sits above the track on the bar chart, and on a line chart on the
 * side of the track that the latest value is not on.
 */

export type ChartKind = "confidence" | "length" | "fillers" | "pace" | "pauses" | "coverage";

/** The two chart frames the artboards use (the viewBox height in user units). */
export type ChartHeight = 104 | 136;

export type ChartScale = {
  kind: "line" | "bar";
  lo: number;
  hi: number;
  /** The three value ticks, top to bottom. */
  ticks: readonly [string, string, string];
};

export const CHART_SCALES: Readonly<Record<ChartKind, ChartScale>> = {
  confidence: { kind: "line", lo: 1, hi: 5, ticks: ["5", "3", "1"] },
  length: { kind: "bar", lo: 0, hi: 120, ticks: ["02:00", "01:00", "0"] },
  fillers: { kind: "line", lo: 0, hi: 6, ticks: ["6", "3", "0"] },
  pace: { kind: "line", lo: 100, hi: 200, ticks: ["200", "150", "100"] },
  pauses: { kind: "line", lo: 0, hi: 6, ticks: ["6", "3", "0"] },
  coverage: { kind: "line", lo: 80, hi: 100, ticks: ["100%", "90%", "80%"] },
};

/** Where the value ticks and the day ticks sit in each frame, as on the artboards. */
const FRAMES: Readonly<Record<ChartHeight, { tickY: readonly [string, string, string]; baseY: string }>> = {
  104: { tickY: ["13.5", "48.5", "83.5"], baseY: "98" },
  136: { tickY: ["15.5", "65.5", "115.5"], baseY: "130" },
};

const X0 = 40;
const X1 = 316;
const BAR_W = 14;
const BAR_R = 4;

export type ChartPointInput = { day_number: number; value: number };

export type ChartInput = {
  kind: ChartKind;
  height: ChartHeight;
  /** Days on the x axis: the days recorded so far. Raised to the last day that has a value. */
  days: number;
  /** One value per day (the day's latest take), in any order. */
  points: ReadonlyArray<ChartPointInput>;
  /**
   * The target track and its label ("90 seconds", "target 140"); none when null. The label sits above
   * the track on a bar chart and, on a line chart, on the side the latest value is not on, unless
   * `side` places it.
   */
  target?: { value: number; label: string; side?: "above" | "below" } | null;
};

export type ChartGeometry = {
  viewBox: string;
  /** The three value ticks, then "Day"; all at x = 30, anchored at their end. */
  valueTicks: Array<{ y: string; text: string }>;
  /** The first day, floor((N + 1) / 2) and the last day, centred on their day. */
  dayTicks: Array<{ x: string; y: string; text: string }>;
  target: { x: string; y: string; width: string; labelX: string; labelY: string; label: string } | null;
  /** Bar charts: one bar per day with a value; the latest day's bar is `isNow`. */
  bars: Array<{ d: string; isNow: boolean }>;
  /** Line charts: the curve, the first day's dot and the latest day's dot; null without values. */
  line: { d: string; first: { cx: string; cy: string }; last: { cx: string; cy: string } } | null;
};

// ---------------------------------------------------------------- Python-compatible number formats

/** The exact decimal expansion of |value| (toFixed is exact; 100 places cover every double a chart produces). */
function exactParts(value: number): { negative: boolean; int: string; frac: string } {
  if (!Number.isFinite(value)) throw new RangeError(`Chart value is not finite: ${value}`);
  const text = Math.abs(value).toFixed(100);
  if (!text.includes(".")) throw new RangeError(`Chart value is out of range: ${value}`);
  const [int, frac] = text.split(".");
  return { negative: value < 0 || Object.is(value, -0), int, frac };
}

/** Adds one to a string of decimal digits. */
function incrementDigits(digits: string): string {
  const out = digits.split("");
  for (let index = out.length - 1; index >= 0; index -= 1) {
    if (out[index] === "9") {
      out[index] = "0";
    } else {
      out[index] = String(Number(out[index]) + 1);
      return out.join("");
    }
  }
  return "1" + out.join("");
}

/**
 * Rounds the digit string `kept`, followed by the discarded digits `rest`, half to even as Python
 * does: up when the discarded part is above one half, to the even neighbour when it is exactly half.
 */
function roundDigits(kept: string, rest: string): string {
  const next = rest.charAt(0);
  const up = next > "5" || (next === "5" && (/[1-9]/.test(rest.slice(1)) || Number(kept.slice(-1)) % 2 === 1));
  return up ? incrementDigits(kept) : kept;
}

/** Python's `format(value, f".{places}f")`. */
export function formatFixed(value: number, places: number): string {
  const { negative, int, frac } = exactParts(value);
  const digits = roundDigits(int + frac.slice(0, places), frac.slice(places));
  const intLength = digits.length - places;
  const intText = digits.slice(0, intLength).replace(/^0+(?=\d)/, "");
  return (negative ? "-" : "") + intText + (places > 0 ? "." + digits.slice(intLength) : "");
}

/** Python's `format(value, "g")`: six significant digits, trailing zeros removed. */
export function formatGeneral(value: number): string {
  const precision = 6;
  const { negative, int, frac } = exactParts(value);
  const sign = negative ? "-" : "";
  const all = int + frac;
  const first = all.search(/[1-9]/);
  if (first < 0) return sign + "0";
  let exponent = int.length - 1 - first;
  let significant = roundDigits(all.slice(first, first + precision), all.slice(first + precision));
  if (significant.length > precision) {
    // 9.999995 rounds to 10.0000: the carry adds a leading digit and moves the exponent.
    significant = significant.slice(0, precision);
    exponent += 1;
  }
  if (exponent < -4 || exponent >= precision) {
    const digits = significant.replace(/0+$/, "");
    const mantissa = digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits;
    const power = Math.abs(exponent);
    return `${sign}${mantissa}e${exponent < 0 ? "-" : "+"}${power < 10 ? "0" : ""}${power}`;
  }
  const intText = exponent >= 0 ? significant.slice(0, exponent + 1) : "0";
  const fracText = (exponent >= 0 ? significant.slice(exponent + 1) : "0".repeat(-exponent - 1) + significant).replace(/0+$/, "");
  return sign + intText + (fracText ? "." + fracText : "");
}

/** Python's `round(value, 2)`. */
function round2(value: number): number {
  return Number(formatFixed(value, 2));
}

/** The artboard script's `num`: two decimals without trailing zeros ("158.29", "47", "18.67"). */
export function formatNumber(value: number): string {
  const text = formatFixed(value, 2);
  return text.replace(/0+$/, "").replace(/\.$/, "");
}

// ---------------------------------------------------------------- Curves

/**
 * A smooth SVG path through every point: a Catmull-Rom spline (cardinal, tension 0) written as cubic
 * Beziers. Fewer than three points are joined by straight segments.
 */
export function smoothPath(points: ReadonlyArray<readonly [number, number]>): string {
  const n = points.length;
  if (n === 0) return "";
  if (n < 3) return "M" + points.map(([x, y]) => `${formatGeneral(x)} ${formatGeneral(y)}`).join("L");
  const slope: number[] = [];
  for (let index = 0; index < n; index += 1) {
    const [ax, ay] = points[Math.max(0, index - 1)];
    const [bx, by] = points[Math.min(n - 1, index + 1)];
    slope.push((by - ay) / (bx - ax));
  }
  let out = `M${formatGeneral(points[0][0])} ${formatGeneral(points[0][1])}`;
  for (let index = 0; index < n - 1; index += 1) {
    const [x0, y0] = points[index];
    const [x1, y1] = points[index + 1];
    const h = x1 - x0;
    out += `C${formatFixed(x0 + h / 3, 2)} ${formatFixed(y0 + slope[index] * h / 3, 2)} `
      + `${formatFixed(x1 - h / 3, 2)} ${formatFixed(y1 - slope[index + 1] * h / 3, 2)} `
      + `${formatGeneral(x1)} ${formatGeneral(y1)}`;
  }
  return out;
}

// ---------------------------------------------------------------- Charts

/** The day ticks: the first day, floor((N + 1) / 2) and the last day, without repeats. */
export function tickDays(days: number): number[] {
  if (days < 1) return [];
  return [...new Set([1, Math.floor((days + 1) / 2), days])];
}

export function chartGeometry(input: ChartInput): ChartGeometry {
  const scale = CHART_SCALES[input.kind];
  const frame = FRAMES[input.height];
  const top = Number(frame.tickY[0]) - 3.5;
  const bottom = Number(frame.tickY[2]) - 3.5;
  const points = input.points
    .filter((point) => Number.isInteger(point.day_number) && point.day_number >= 1 && Number.isFinite(point.value))
    .slice()
    .sort((a, b) => a.day_number - b.day_number);
  const days = Math.max(input.days, points.at(-1)?.day_number ?? 0);

  // A value beyond the drawn scale stays on the plot, at its edge.
  const y = (value: number) => {
    const clamped = Math.min(scale.hi, Math.max(scale.lo, value));
    return bottom - (clamped - scale.lo) / (scale.hi - scale.lo) * (bottom - top);
  };
  // Bars are centred on their day, so the first one starts half a bar inside the plot.
  const xFirst = scale.kind === "bar" ? X0 + BAR_W / 2 : X0;
  const step = days > 1 ? (X1 - xFirst) / (days - 1) : 0;
  const x = (day: number) => xFirst + (day - 1) * step;

  const valueTicks = [
    ...frame.tickY.map((tickY, index) => ({ y: tickY, text: scale.ticks[index] })),
    { y: frame.baseY, text: "Day" },
  ];
  const dayTicks = tickDays(days).map((day) => ({ x: formatNumber(x(day)), y: frame.baseY, text: String(day) }));

  let target: ChartGeometry["target"] = null;
  if (input.target) {
    const { value, label, side } = input.target;
    const from = X0;
    const to = scale.kind === "bar" ? X1 + BAR_W / 2 : X1;
    const latest = points.at(-1)?.value;
    // Above the track on the bar chart (bars rise into the space below it); on a line chart, on the
    // side the latest value is not on.
    const above = side ? side === "above" : scale.kind === "bar" || latest === undefined || latest < value;
    const labelY = above ? y(value) - 7 : y(value) + 14;
    target = {
      x: formatNumber(from),
      y: formatNumber(y(value) - 3),
      width: formatNumber(to - from),
      labelX: formatNumber(to),
      labelY: formatNumber(labelY),
      label,
    };
  }

  const bars: ChartGeometry["bars"] = [];
  let line: ChartGeometry["line"] = null;
  if (scale.kind === "bar") {
    points.forEach((point, index) => {
      const left = x(point.day_number) - BAR_W / 2;
      const right = x(point.day_number) + BAR_W / 2;
      const peak = y(point.value);
      // A bar shorter than its corner radius keeps a flat top inside its own height.
      const radius = Math.min(BAR_R, bottom - peak);
      bars.push({
        d: `M${formatNumber(left)} ${formatNumber(bottom)}V${formatNumber(peak + radius)}`
          + `Q${formatNumber(left)} ${formatNumber(peak)} ${formatNumber(left + radius)} ${formatNumber(peak)}`
          + `H${formatNumber(right - radius)}Q${formatNumber(right)} ${formatNumber(peak)} ${formatNumber(right)} ${formatNumber(peak + radius)}`
          + `V${formatNumber(bottom)}Z`,
        isNow: index === points.length - 1,
      });
    });
  } else if (points.length > 0) {
    const knots = points.map((point) => [x(point.day_number), round2(y(point.value))] as const);
    const [firstX, firstY] = knots[0];
    const [lastX, lastY] = knots[knots.length - 1];
    line = {
      d: smoothPath(knots),
      first: { cx: formatNumber(firstX), cy: formatNumber(firstY) },
      last: { cx: formatNumber(lastX), cy: formatNumber(lastY) },
    };
  }

  return { viewBox: `0 0 326 ${input.height}`, valueTicks, dayTicks, target, bars, line };
}
