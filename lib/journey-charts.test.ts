import { describe, expect, it } from "vitest";
import { chartGeometry, formatFixed, formatGeneral, formatNumber, smoothPath, tickDays, type ChartKind } from "./journey-charts";

/** Dan's series through day 8, the sample moment of the artboards (evening of day 9, before it is recorded). */
const SERIES: Record<ChartKind, number[]> = {
  confidence: [2, 2, 3, 3, 3, 4, 3, 4],
  length: [112, 104, 99, 98, 95, 90, 92, 91],
  fillers: [4.8, 4.1, 4.4, 3.6, 3.2, 3.5, 2.9, 2.0],
  pace: [121, 130, 137, 138, 143, 149, 147, 152],
  pauses: [5, 4, 4, 3, 2, 3, 2, 1],
  coverage: [88, 90, 91, 93, 92, 95, 95, 96],
};

const points = (kind: ChartKind) => SERIES[kind].map((value, index) => ({ day_number: index + 1, value }));

describe("Python-compatible number formats", () => {
  it("writes `:g` with six significant digits and no trailing zeros", () => {
    expect(formatGeneral(40)).toBe("40");
    expect(formatGeneral(0)).toBe("0");
    expect(formatGeneral(316)).toBe("316");
    expect(formatGeneral(65.3)).toBe("65.3");
    expect(formatGeneral(40 + 276 / 7)).toBe("79.4286");
    expect(formatGeneral(40 + 3 * (276 / 7))).toBe("158.286");
    expect(formatGeneral(9.9999996)).toBe("10");
    expect(formatGeneral(0.0001234)).toBe("0.0001234");
    expect(formatGeneral(0.00001234)).toBe("1.234e-05");
    expect(formatGeneral(1234567)).toBe("1.23457e+06");
    expect(formatGeneral(-2.5)).toBe("-2.5");
  });

  it("writes `.2f` from the exact binary value and sends exact halves to the even neighbour", () => {
    expect(formatFixed(87, 2)).toBe("87.00");
    expect(formatFixed(53.142857142857146, 2)).toBe("53.14");
    expect(formatFixed(0.125, 2)).toBe("0.12");
    expect(formatFixed(0.375, 2)).toBe("0.38");
    expect(formatFixed(2.675, 2)).toBe("2.67");
    expect(formatFixed(99.995, 2)).toBe("100.00");
    expect(formatFixed(-0.001, 2)).toBe("-0.00");
  });

  it("drops trailing zeros the way the artboard script's num() does", () => {
    expect(formatNumber(47)).toBe("47");
    expect(formatNumber(47 + 3 * (269 / 7))).toBe("162.29");
    expect(formatNumber(18.666666666666671)).toBe("18.67");
    expect(formatNumber(33.5)).toBe("33.5");
    expect(formatNumber(0)).toBe("0");
  });
});

describe("smoothPath", () => {
  it("joins fewer than three points with straight segments", () => {
    expect(smoothPath([])).toBe("");
    expect(smoothPath([[40, 24]])).toBe("M40 24");
    expect(smoothPath([[40, 87], [316, 37]])).toBe("M40 87L316 37");
  });

  it("passes a Catmull-Rom curve through every point", () => {
    expect(smoothPath([[40, 87], [49.59, 87], [59.17, 62]])).toBe(
      "M40 87C43.20 87.00 46.39 91.17 49.59 87C52.78 82.84 55.98 70.33 59.17 62",
    );
  });
});

describe("tickDays", () => {
  it("ticks the first day, floor((N + 1) / 2) and the last day without repeats", () => {
    expect(tickDays(8)).toEqual([1, 4, 8]);
    expect(tickDays(9)).toEqual([1, 5, 9]);
    expect(tickDays(3)).toEqual([1, 2, 3]);
    expect(tickDays(2)).toEqual([1, 2]);
    expect(tickDays(1)).toEqual([1]);
    expect(tickDays(0)).toEqual([]);
  });
});

describe("chartGeometry on the Progress artboard (phone)", () => {
  it("draws Confidence as on the artboard", () => {
    const chart = chartGeometry({ kind: "confidence", height: 136, days: 8, points: points("confidence") });
    expect(chart.viewBox).toBe("0 0 326 136");
    expect(chart.valueTicks).toEqual([
      { y: "15.5", text: "5" },
      { y: "65.5", text: "3" },
      { y: "115.5", text: "1" },
      { y: "130", text: "Day" },
    ]);
    expect(chart.dayTicks).toEqual([
      { x: "40", y: "130", text: "1" },
      { x: "158.29", y: "130", text: "4" },
      { x: "316", y: "130", text: "8" },
    ]);
    expect(chart.target).toBeNull();
    expect(chart.bars).toEqual([]);
    expect(chart.line).toEqual({
      d: "M40 87C53.14 87.00 66.29 91.17 79.4286 87C92.57 82.83 105.71 66.17 118.857 62C132.00 57.83 145.14 62.00 158.286 62C171.43 62.00 184.57 66.17 197.714 62C210.86 57.83 224.00 37.00 237.143 37C250.29 37.00 263.43 62.00 276.571 62C289.71 62.00 302.86 45.33 316 37",
      first: { cx: "40", cy: "87" },
      last: { cx: "316", cy: "37" },
    });
  });

  it("draws Length against 90 seconds as on the artboard, the track before the bars and its label above it", () => {
    const chart = chartGeometry({ kind: "length", height: 136, days: 8, points: points("length"), target: { value: 90, label: "90 seconds" } });
    expect(chart.valueTicks.map((tick) => tick.text)).toEqual(["02:00", "01:00", "0", "Day"]);
    expect(chart.dayTicks.map((tick) => tick.x)).toEqual(["47", "162.29", "316"]);
    expect(chart.target).toEqual({ x: "40", y: "34", width: "283", labelX: "323", labelY: "30", label: "90 seconds" });
    expect(chart.bars).toEqual([
      { d: "M40 112V22.67Q40 18.67 44 18.67H50Q54 18.67 54 22.67V112Z", isNow: false },
      { d: "M78.43 112V29.33Q78.43 25.33 82.43 25.33H88.43Q92.43 25.33 92.43 29.33V112Z", isNow: false },
      { d: "M116.86 112V33.5Q116.86 29.5 120.86 29.5H126.86Q130.86 29.5 130.86 33.5V112Z", isNow: false },
      { d: "M155.29 112V34.33Q155.29 30.33 159.29 30.33H165.29Q169.29 30.33 169.29 34.33V112Z", isNow: false },
      { d: "M193.71 112V36.83Q193.71 32.83 197.71 32.83H203.71Q207.71 32.83 207.71 36.83V112Z", isNow: false },
      { d: "M232.14 112V41Q232.14 37 236.14 37H242.14Q246.14 37 246.14 41V112Z", isNow: false },
      { d: "M270.57 112V39.33Q270.57 35.33 274.57 35.33H280.57Q284.57 35.33 284.57 39.33V112Z", isNow: false },
      { d: "M309 112V40.17Q309 36.17 313 36.17H319Q323 36.17 323 40.17V112Z", isNow: true },
    ]);
    expect(chart.line).toBeNull();
  });

  it("draws Filler words a minute as on the artboard", () => {
    const chart = chartGeometry({ kind: "fillers", height: 104, days: 8, points: points("fillers") });
    expect(chart.valueTicks).toEqual([
      { y: "13.5", text: "6" },
      { y: "48.5", text: "3" },
      { y: "83.5", text: "0" },
      { y: "98", text: "Day" },
    ]);
    expect(chart.dayTicks.map((tick) => [tick.x, tick.y])).toEqual([["40", "98"], ["158.29", "98"], ["316", "98"]]);
    expect(chart.line?.d).toBe(
      "M40 24C53.14 26.72 66.29 31.39 79.4286 32.17C92.57 32.95 105.71 27.70 118.857 28.67C132.00 29.64 145.14 35.67 158.286 38C171.43 40.33 184.57 42.48 197.714 42.67C210.86 42.87 224.00 38.59 237.143 39.17C250.29 39.75 263.43 43.25 276.571 46.17C289.71 49.09 302.86 53.17 316 56.67",
    );
    expect(chart.line?.first).toEqual({ cx: "40", cy: "24" });
    expect(chart.line?.last).toEqual({ cx: "316", cy: "56.67" });
  });

  it("draws Pace against target with its label below the track when the latest value is above it", () => {
    const chart = chartGeometry({ kind: "pace", height: 104, days: 8, points: points("pace"), target: { value: 140, label: "target 140" } });
    expect(chart.valueTicks.map((tick) => tick.text)).toEqual(["200", "150", "100", "Day"]);
    expect(chart.target).toEqual({ x: "40", y: "49", width: "276", labelX: "316", labelY: "66", label: "target 140" });
    expect(chart.line?.d).toBe(
      "M40 65.3C53.14 63.20 66.29 60.87 79.4286 59C92.57 57.13 105.71 55.03 118.857 54.1C132.00 53.17 145.14 54.10 158.286 53.4C171.43 52.70 184.57 51.18 197.714 49.9C210.86 48.62 224.00 46.17 237.143 45.7C250.29 45.23 263.43 47.45 276.571 47.1C289.71 46.75 302.86 44.77 316 43.6",
    );
    expect(chart.line?.first).toEqual({ cx: "40", cy: "65.3" });
    expect(chart.line?.last).toEqual({ cx: "316", cy: "43.6" });
  });

  it("draws Long pauses as on the artboard", () => {
    const chart = chartGeometry({ kind: "pauses", height: 104, days: 8, points: points("pauses") });
    expect(chart.line?.d).toBe(
      "M40 21.67C53.14 25.56 66.29 31.39 79.4286 33.33C92.57 35.27 105.71 31.38 118.857 33.33C132.00 35.27 145.14 41.11 158.286 45C171.43 48.89 184.57 56.67 197.714 56.67C210.86 56.67 224.00 45.00 237.143 45C250.29 45.00 263.43 52.78 276.571 56.67C289.71 60.56 302.86 64.44 316 68.33",
    );
    expect(chart.line?.first).toEqual({ cx: "40", cy: "21.67" });
    expect(chart.line?.last).toEqual({ cx: "316", cy: "68.33" });
  });

  it("draws On script as on the artboard", () => {
    const chart = chartGeometry({ kind: "coverage", height: 104, days: 8, points: points("coverage") });
    expect(chart.valueTicks.map((tick) => tick.text)).toEqual(["100%", "90%", "80%", "Day"]);
    expect(chart.line?.d).toBe(
      "M40 52C53.14 49.67 66.29 46.75 79.4286 45C92.57 43.25 105.71 43.25 118.857 41.5C132.00 39.75 145.14 35.08 158.286 34.5C171.43 33.92 184.57 39.17 197.714 38C210.86 36.83 224.00 29.25 237.143 27.5C250.29 25.75 263.43 28.08 276.571 27.5C289.71 26.92 302.86 25.17 316 24",
    );
    expect(chart.line?.last).toEqual({ cx: "316", cy: "24" });
  });
});

describe("chartGeometry on the DeskJourney artboard", () => {
  it("draws Filler words a minute in the taller frame as on the artboard", () => {
    const chart = chartGeometry({ kind: "fillers", height: 136, days: 8, points: points("fillers") });
    expect(chart.valueTicks.map((tick) => tick.y)).toEqual(["15.5", "65.5", "115.5", "130"]);
    expect(chart.line?.d).toBe(
      "M40 32C53.14 35.89 66.29 42.56 79.4286 43.67C92.57 44.78 105.71 37.28 118.857 38.67C132.00 40.06 145.14 48.67 158.286 52C171.43 55.33 184.57 58.39 197.714 58.67C210.86 58.95 224.00 52.84 237.143 53.67C250.29 54.50 263.43 59.50 276.571 63.67C289.71 67.84 302.86 73.67 316 78.67",
    );
    expect(chart.line?.first).toEqual({ cx: "40", cy: "32" });
    expect(chart.line?.last).toEqual({ cx: "316", cy: "78.67" });
  });
});

describe("chartGeometry with real data", () => {
  it("spans the x axis over the recorded days and leaves a day without a value out of the curve", () => {
    const withoutDayTwo = points("confidence").filter((point) => point.day_number !== 2);
    const chart = chartGeometry({ kind: "confidence", height: 136, days: 8, points: withoutDayTwo });
    expect(chart.dayTicks.map((tick) => tick.text)).toEqual(["1", "4", "8"]);
    expect(chart.line?.d.startsWith("M40 87C")).toBe(true);
    // Day 3 sits at its own place on the axis, two steps from day 1.
    expect(chart.line?.d).toContain(" 118.857 62C");
    expect(chart.line?.d).not.toContain(" 79.4286 87C");
  });

  it("plots only the first day on Free over the axis of the recorded days", () => {
    const chart = chartGeometry({ kind: "pace", height: 104, days: 8, points: [{ day_number: 1, value: 121 }], target: { value: 140, label: "target 140" } });
    expect(chart.dayTicks.map((tick) => tick.text)).toEqual(["1", "4", "8"]);
    expect(chart.line).toEqual({ d: "M40 65.3", first: { cx: "40", cy: "65.3" }, last: { cx: "40", cy: "65.3" } });
    // By the rule the label avoids the latest value, which is below the track here.
    expect(chart.target?.labelY).toBe("45");
  });

  it("places the target label on the side it is given", () => {
    const target = { value: 140, label: "target 140" };
    const below = chartGeometry({ kind: "pace", height: 104, days: 8, points: [{ day_number: 1, value: 121 }], target: { ...target, side: "below" } });
    expect(below.target?.labelY).toBe("66");
    const above = chartGeometry({ kind: "pace", height: 104, days: 8, points: points("pace"), target: { ...target, side: "above" } });
    expect(above.target?.labelY).toBe("45");
  });

  it("sorts the points by day and raises the axis to the last day with a value", () => {
    const chart = chartGeometry({ kind: "pauses", height: 104, days: 2, points: [{ day_number: 3, value: 1 }, { day_number: 1, value: 5 }] });
    expect(chart.dayTicks.map((tick) => tick.text)).toEqual(["1", "2", "3"]);
    expect(chart.line?.first).toEqual({ cx: "40", cy: "21.67" });
    expect(chart.line?.last).toEqual({ cx: "316", cy: "68.33" });
  });

  it("keeps a single recorded day at the start of the axis", () => {
    const chart = chartGeometry({ kind: "length", height: 136, days: 1, points: [{ day_number: 1, value: 88 }], target: { value: 90, label: "90 seconds" } });
    expect(chart.dayTicks).toEqual([{ x: "47", y: "130", text: "1" }]);
    expect(chart.bars).toHaveLength(1);
    expect(chart.bars[0].isNow).toBe(true);
    expect(chart.bars[0].d.startsWith("M40 112V")).toBe(true);
  });

  it("draws an empty chart without marks", () => {
    const chart = chartGeometry({ kind: "fillers", height: 104, days: 0, points: [] });
    expect(chart.dayTicks).toEqual([]);
    expect(chart.line).toBeNull();
    expect(chart.bars).toEqual([]);
    expect(chart.valueTicks).toHaveLength(4);
  });

  it("keeps values beyond the drawn scale on the plot, at its edge", () => {
    const chart = chartGeometry({ kind: "pace", height: 104, days: 2, points: [{ day_number: 1, value: 80 }, { day_number: 2, value: 260 }] });
    expect(chart.line?.first.cy).toBe("80");
    expect(chart.line?.last.cy).toBe("10");
  });

  it("flattens the corners of a bar shorter than its radius", () => {
    const chart = chartGeometry({ kind: "length", height: 136, days: 1, points: [{ day_number: 1, value: 2 }] });
    expect(chart.bars[0].d).toBe("M40 112V112Q40 110.33 41.67 110.33H52.33Q54 110.33 54 112V112Z");
  });

  it("ignores points that are not on a day", () => {
    const chart = chartGeometry({ kind: "pauses", height: 104, days: 1, points: [{ day_number: 0, value: 2 }, { day_number: 1, value: Number.NaN }] });
    expect(chart.line).toBeNull();
  });
});
