import type { ReactNode } from "react";
import type { ChartPoint, ProgressChart, ProgressView } from "@/lib/journeys";
import { chartGeometry, type ChartGeometry, type ChartHeight, type ChartInput, type ChartKind } from "@/lib/journey-charts";
import { formatDuration, rateUnitLabel } from "@/lib/format";

/** How a chart's accessible name reads its values: "Day 1 is 2" or "2 on Day 1", as each artboard words it. */
type LabelStyle = "is" | "on";

type Board = { heights: Record<ChartKind, ChartHeight>; labels: Record<ChartKind, LabelStyle> };

/** The two artboards that draw the charts: Progress on the phone and the large-screen Journeys page. */
const BOARDS: Record<"phone" | "desk", Board> = {
  phone: {
    heights: { confidence: 136, length: 136, fillers: 104, pace: 104, pauses: 104, coverage: 104 },
    labels: { confidence: "is", length: "is", fillers: "is", pace: "is", pauses: "on", coverage: "on" },
  },
  desk: {
    heights: { confidence: 136, length: 136, fillers: 136, pace: 104, pauses: 104, coverage: 104 },
    labels: { confidence: "on", length: "is", fillers: "on", pace: "is", pauses: "on", coverage: "on" },
  },
};

export type ChartTile = {
  kind: ChartKind;
  name: string;
  /** The latest value, in the tile header. */
  value: ReactNode;
  /** The chart's accessible name. */
  label: string;
  geometry: ChartGeometry;
  /** Free plots only the first take in the AI charts: the curve and the latest dot are hidden. */
  firstTakeOnly: boolean;
};

function unitWords(unit: "wpm" | "cpm", language: string): string {
  if (unit === "cpm") return "characters";
  return language.toLowerCase().split(/[-_]/)[0] === "vi" ? "syllables" : "words";
}

/** The six charts of a journey with their headers and names. */
export function progressCharts(view: ProgressView, board: "phone" | "desk"): ChartTile[] {
  const settings = BOARDS[board];
  const seconds = view.journey.take_seconds;
  const all: ProgressChart[] = [view.confidence, view.length, view.fillers, view.pace, view.long_pauses, view.on_script];
  // The x axis of every chart covers the days recorded so far.
  const days = Math.max(0, ...all.flatMap((chart) => chart.points.map((point) => point.day_number)));
  const unit = rateUnitLabel(view.pace.unit, view.journey.language);

  const tile = (
    kind: ChartKind,
    name: string,
    chart: ProgressChart,
    show: (value: number) => string,
    header: (latest: number) => ReactNode,
    prefix: string,
    options: { target?: ChartInput["target"]; suffix?: string; ai?: boolean } = {},
  ): ChartTile => {
    const firstTakeOnly = Boolean(options.ai && view.ai_first_take_only);
    const say = (point: ChartPoint) => settings.labels[kind] === "is"
      ? `Day ${point.day_number} is ${show(point.value)}`
      : `${show(point.value)} on Day ${point.day_number}`;
    const first = chart.points[0];
    const last = chart.points.at(-1);
    const parts = [first, last !== first ? last : undefined].filter((point): point is ChartPoint => point !== undefined).map(say);
    const label = `${prefix}${parts.length ? `: ${parts.join(", ")}` : ""}${options.suffix ?? ""}.`
      + (firstTakeOnly ? " Later days are not measured." : "");
    return {
      kind,
      name,
      value: chart.latest === null ? "–" : header(chart.latest),
      label,
      geometry: chartGeometry({ kind, height: settings.heights[kind], days, points: chart.points, target: options.target }),
      firstTakeOnly,
    };
  };

  const confidence = (value: number) => String(value);
  const length = (value: number) => formatDuration(value * 1000);
  const fillers = (value: number) => value.toFixed(1);
  const whole = (value: number) => String(Math.round(value));
  const percent = (value: number) => `${Math.round(value)}%`;
  const pace = view.pace.target;

  return [
    tile("confidence", "Confidence", view.confidence, confidence,
      (latest) => <>{`${confidence(latest)} `}<small>of 5</small></>,
      "Self-rated confidence on a scale of 1 to 5"),
    tile("length", `Length against ${seconds} seconds`, view.length, length, length,
      `Length of each take against ${seconds} seconds`,
      { target: { value: seconds, label: `${seconds} seconds` } }),
    tile("fillers", "Filler words a minute", view.fillers, fillers, fillers,
      "Filler words a minute", { ai: true }),
    tile("pace", "Pace against target", view.pace, whole,
      (latest) => <>{`${whole(latest)} `}<small>{unit}</small></>,
      `Pace in ${unitWords(view.pace.unit, view.journey.language)} per minute`,
      { target: pace === null ? null : { value: pace, label: `target ${pace}` }, suffix: pace === null ? "" : `, target ${pace}`, ai: true }),
    tile("pauses", "Long pauses", view.long_pauses, whole, whole, "Long pauses", { ai: true }),
    tile("coverage", "On script", view.on_script, percent, percent, "On script", { ai: true }),
  ];
}

/**
 * One chart tile: the name and latest value, then the plot. The line draws itself in: measured as one unit
 * long (`pathLength`), its dash runs from start to end with the motion layer's `m-draw`, and a pen point
 * (`ch-pen`) rides the line's own path at the same pace to where the latest dot lands.
 */
export function JourneyChart({ tile }: { tile: ChartTile }) {
  const { geometry, firstTakeOnly } = tile;
  const hide = firstTakeOnly ? " pg-hide" : "";
  return (
    <figure className="card pg-chart">
      <figcaption className="row between is-base">
        <h3 className="pg-name">{tile.name}</h3>
        <p className="stat-value">{tile.value}</p>
      </figcaption>
      <svg className="chart" viewBox={geometry.viewBox} role="img" aria-label={tile.label}>
        {geometry.valueTicks.map((tick) => (
          <text key={`value-${tick.y}`} className="ch-tick pg-end" x="30" y={tick.y}>{tick.text}</text>
        ))}
        {geometry.dayTicks.map((tick) => (
          <text key={`day-${tick.text}`} className="ch-tick pg-mid" x={tick.x} y={tick.y}>{tick.text}</text>
        ))}
        {geometry.target && (
          <>
            <rect className="ch-target" x={geometry.target.x} y={geometry.target.y} width={geometry.target.width} height="6" rx="3"></rect>
            <text className="ch-tick pg-end" x={geometry.target.labelX} y={geometry.target.labelY}>{geometry.target.label}</text>
          </>
        )}
        {geometry.bars.map((bar, index) => (
          <path key={index} className={bar.isNow ? "ch-bar is-now" : "ch-bar"} d={bar.d}></path>
        ))}
        {geometry.line && (
          <>
            <path className={`ch-line m-draw${hide}`} d={geometry.line.d} pathLength={1}></path>
            {!firstTakeOnly && <circle className="ch-pen" r="4" style={{ offsetPath: `path("${geometry.line.d}")` }} aria-hidden="true"></circle>}
            <circle className="ch-dot" cx={geometry.line.first.cx} cy={geometry.line.first.cy} r="4.5"></circle>
            <circle className={`ch-dot is-now${hide}`} cx={geometry.line.last.cx} cy={geometry.line.last.cy} r="4.5"></circle>
          </>
        )}
      </svg>
    </figure>
  );
}
