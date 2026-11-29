"use client";

import Link from "next/link";
import { useLocale } from "./app-providers";
import { rateUnitLabel } from "@/lib/format";
import type { Direction, ProgressPoint } from "@/lib/progress-summary";

type Comparison = { pace: Direction; fillers: Direction; pauses: Direction; coverage: Direction };
type ProgressData = {
  plan: { language: string; start_date: string } | null;
  ready_recordings?: number;
  points?: ProgressPoint[];
  first?: ProgressPoint | null;
  latest?: ProgressPoint | null;
  comparison?: Comparison | null;
};

type Trend = "pace" | "fillers" | "pauses" | "coverage";

function directionCopy(direction: Direction, vi: boolean) {
  if (direction === "better") return vi ? "↑ Tốt hơn" : "↑ Better";
  if (direction === "worse") return vi ? "↓ Kém hơn" : "↓ Worse";
  return vi ? "= Giữ vững" : "= Steady";
}

function rateText(point: ProgressPoint, vi: boolean, lang: string) {
  return `${point.rate} ${rateUnitLabel(point.rate_unit, vi ? "vi" : "en", lang)}`;
}

function metricRows(point: ProgressPoint, vi: boolean, lang: string): Array<{
  key: keyof Comparison;
  label: string;
  value: string;
}> {
  return [
    {
      key: "pace",
      label: vi ? "Tốc độ" : "Pace",
      value: `${rateText(point, vi, lang)} · ${vi ? "mục tiêu" : "target"} ${point.target_rate}`,
    },
    {
      key: "fillers",
      label: vi ? "Từ đệm/phút" : "Fillers/min",
      value: point.fillers_per_min.toFixed(1),
    },
    {
      key: "pauses",
      label: vi ? "Ngắt quãng dài" : "Long pauses",
      value: String(point.long_pauses),
    },
    {
      key: "coverage",
      label: vi ? "Bám kịch bản" : "Script coverage",
      value: `${Math.round(point.script_coverage * 100)}%`,
    },
  ];
}

function ProgressColumn({
  point,
  vi,
  lang,
  comparison,
  showDirections,
}: {
  point: ProgressPoint;
  vi: boolean;
  lang: string;
  comparison: Comparison | null;
  showDirections: boolean;
}) {
  return (
    <section className="progress-column">
      <div className="progress-column-heading">
        <h2>{vi ? `Ngày ${point.day_number}` : `Day ${point.day_number}`}</h2>
        {showDirections && point.day_number === 30 && (
          <span className="progress-final-badge">{vi ? "Ngày cuối" : "Final day"}</span>
        )}
      </div>
      <div className="progress-player-wrap">
        {point.kind === "video"
          ? <video className="progress-player" playsInline controls preload="metadata" src={`/api/recordings/${point.recording_id}/media`} />
          : <audio className="progress-player" controls preload="metadata" src={`/api/recordings/${point.recording_id}/media`} />}
      </div>
      <dl className="progress-metrics">
        {metricRows(point, vi, lang).map((metric) => {
          const direction = showDirections ? comparison?.[metric.key] : undefined;
          return (
            <div className="progress-metric" key={metric.key}>
              <dt>{metric.label}</dt>
              <dd>{metric.value}</dd>
              {direction && (
                <span
                  className={`progress-direction progress-direction-${direction}`}
                  aria-label={directionCopy(direction, vi)}
                >
                  {directionCopy(direction, vi)}
                </span>
              )}
            </div>
          );
        })}
      </dl>
    </section>
  );
}

function niceMaximum(value: number) {
  const exponent = Math.floor(Math.log10(value));
  const magnitude = 10 ** exponent;
  const normalized = value / magnitude;
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return nice * magnitude;
}

function trendValue(point: ProgressPoint, trend: Trend) {
  if (trend === "pace") return point.rate;
  if (trend === "fillers") return point.fillers_per_min;
  if (trend === "pauses") return point.long_pauses;
  return point.script_coverage * 100;
}

function trendName(trend: Trend, vi: boolean) {
  if (trend === "pace") return vi ? "Tốc độ nói" : "Speaking pace";
  if (trend === "fillers") return vi ? "Từ đệm mỗi phút" : "Fillers per minute";
  if (trend === "pauses") return vi ? "Ngắt quãng dài" : "Long pauses";
  return vi ? "Bám kịch bản" : "Script coverage";
}

function trendUnit(trend: Trend, point: ProgressPoint, vi: boolean, lang: string) {
  if (trend === "pace") return rateUnitLabel(point.rate_unit, vi ? "vi" : "en", lang);
  if (trend === "fillers") return vi ? "từ đệm/phút" : "fillers/min";
  if (trend === "pauses") return vi ? "lần" : "pauses";
  return "%";
}

function trendPointTitle(point: ProgressPoint, trend: Trend, vi: boolean, lang: string) {
  const value = trendValue(point, trend);
  const displayValue = trend === "fillers" ? value.toFixed(1) : trend === "coverage" ? `${Math.round(value)}%` : String(value);
  const unit = trendUnit(trend, point, vi, lang);
  return `${vi ? "Ngày" : "Day"} ${point.day_number}: ${displayValue}${trend === "coverage" ? "" : ` ${unit}`}`;
}

function ProgressChart({
  points,
  trend,
  vi,
  lang,
  integer = false,
}: {
  points: ProgressPoint[];
  trend: Trend;
  vi: boolean;
  lang: string;
  integer?: boolean;
}) {
  const title = trendName(trend, vi);
  const latest = points.at(-1)!;
  const values = points.map((point) => trendValue(point, trend));
  const target = trend === "pace" ? latest.target_rate : null;
  const maxValue = integer
    ? Math.max(1, Math.ceil(Math.max(0, ...values)))
    : niceMaximum(Math.max(1, ...values, target ?? 0) * 1.08);
  const tickLabels = new Set<string>();
  const yTicks = (integer ? [0, Math.round(maxValue / 2), maxValue] : [maxValue / 3, maxValue * 2 / 3])
    .map((value) => ({
      value,
      label: trend === "fillers" ? value.toFixed(1) : String(Math.round(value)),
    }))
    .filter(({ label }) => {
      if (tickLabels.has(label)) return false;
      tickLabels.add(label);
      return true;
    });
  const left = 48;
  const right = 374;
  const top = 20;
  const bottom = 142;
  const x = (day: number) => left + ((day - 1) / 29) * (right - left);
  const y = (value: number) => bottom - (value / maxValue) * (bottom - top);
  const polyline = points.map((point) => `${x(point.day_number)},${y(trendValue(point, trend))}`).join(" ");
  const firstValue = trendValue(points[0], trend);
  const latestValue = trendValue(latest, trend);
  const formatForLabel = (value: number) => trend === "fillers"
    ? value.toFixed(1)
    : trend === "coverage" ? `${Math.round(value)}%` : String(value);
  const ariaUnit = trend === "coverage" ? "" : ` ${trendUnit(trend, latest, vi, lang)}`;
  const ariaLabel = `${title}: ${vi ? "ngày" : "day"} ${points[0].day_number} ${formatForLabel(firstValue)} → ${vi ? "ngày" : "day"} ${latest.day_number} ${formatForLabel(latestValue)}${ariaUnit}`;

  return (
    <article className="card progress-chart-card">
      <h3>{title}</h3>
      {trend === "pace" && (
        <p className="progress-chart-note">
          {vi ? `Mục tiêu mới nhất: ${latest.target_rate} ${trendUnit(trend, latest, vi, lang)}` : `Latest target: ${latest.target_rate} ${trendUnit(trend, latest, vi, lang)}`}
        </p>
      )}
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">{vi ? "Ngày" : "Day"}</th>
            <th scope="col">{vi ? "Giá trị" : "Value"}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.recording_id}>
              <th scope="row">{point.day_number}</th>
              <td>
                {formatForLabel(trendValue(point, trend))}
                {trend === "coverage" ? "" : ` ${trendUnit(trend, point, vi, lang)}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <svg className="progress-chart" viewBox="0 0 390 180" role="img" aria-label={ariaLabel}>
        {yTicks.map(({ value, label }) => {
          return (
            <g key={label}>
              <line className="progress-gridline" x1={left} x2={right} y1={y(value)} y2={y(value)} />
              <text className="progress-y-tick" x={left - 8} y={y(value) + 4} textAnchor="end">
                {label}
              </text>
            </g>
          );
        })}
        {target !== null && (
          <>
            <line className="progress-target-line" x1={left} x2={right} y1={y(target)} y2={y(target)} />
            <text className="progress-target-label" x={right - 2} y={Math.max(top + 10, y(target) - 5)} textAnchor="end">
              {vi ? "mục tiêu" : "target"}
            </text>
          </>
        )}
        <line className="progress-axis" x1={left} x2={right} y1={bottom} y2={bottom} />
        <polyline className="progress-line" points={polyline} />
        {points.map((point) => (
          <circle
            className="progress-dot"
            cx={x(point.day_number)}
            cy={y(trendValue(point, trend))}
            r="4"
            key={point.recording_id}
          >
            <title>{trendPointTitle(point, trend, vi, lang)}</title>
          </circle>
        ))}
        {[1, 10, 20, 30].map((day) => (
          <g key={day}>
            <line className="progress-tick" x1={x(day)} x2={x(day)} y1={bottom} y2={bottom + 4} />
            <text className="progress-x-tick" x={x(day)} y={bottom + 20} textAnchor="middle">{day}</text>
          </g>
        ))}
      </svg>
    </article>
  );
}

export function Progress({ data, aiLocked }: { data: ProgressData; aiLocked: boolean }) {
  const locale = useLocale();
  const vi = locale === "vi";
  const lang = data.plan?.language ?? "";
  const loading = false;
  const error = false;

  const points = data?.points ?? [];
  const readyRecordings = data?.ready_recordings ?? 0;
  const first = data?.first ?? points[0] ?? null;
  const latest = data?.latest ?? null;
  const singlePoint = first !== null && latest === null;
  const focus = latest ?? (singlePoint ? first : null);

  return (
    <main className="content progress-page">
      <header className="progress-header">
        <span className="eyebrow">{vi ? "TIẾN BỘ" : "PROGRESS"}</span>
        <h1 className="section-title">{vi ? "Bạn đã đi được bao xa." : "How far you've come."}</h1>
        <p className="muted">{vi ? `${points.length}/30 ngày đã có nhận xét AI` : `${points.length}/30 days with AI feedback`}</p>
      </header>

      {loading && <p className="muted">{vi ? "Đang tải tiến độ…" : "Loading progress…"}</p>}
      {error && <p className="error">{vi ? "Không thể tải tiến độ." : "Could not load progress."}</p>}

      {!loading && !error && points.length === 0 && (
        <section className="card progress-empty">
          <p>{readyRecordings > 0
            ? (vi
              ? `Bạn đã có ${readyRecordings} bản ghi nhưng chưa có phân tích AI. Biểu đồ tiến bộ dựa trên tốc độ, từ đệm và ngắt quãng mà AI đo được.`
              : `You have ${readyRecordings} takes without AI analysis yet. Progress charts use the pace, fillers and pauses that AI measures.`)
            : (vi
              ? "Nhận xét AI chạy sau mỗi lần ghi. Hoàn thành ngày đầu tiên để bắt đầu theo dõi."
              : "AI feedback runs after each take. Complete your first day to start tracking progress.")}</p>
          <Link
            className="button button-primary"
            href={readyRecordings > 0 ? "/library" : "/dashboard"}
          >
            {readyRecordings > 0
              ? (vi ? "Mở Thư viện →" : "Open Library →")
              : (vi ? "Về lộ trình →" : "Go to dashboard →")}
          </Link>
        </section>
      )}

      {!loading && !error && first && points.length > 0 && (
        <>
          <section className="card progress-compare">
            <div className={`progress-compare-grid ${latest ? "" : "progress-compare-single"}`}>
              <ProgressColumn point={first} vi={vi} lang={lang} comparison={data?.comparison ?? null} showDirections={false} />
              {latest && <ProgressColumn point={latest} vi={vi} lang={lang} comparison={data?.comparison ?? null} showDirections />}
            </div>
            {!latest && (
              <p className="progress-compare-note">
                {vi ? "Ghi và nhận xét thêm một ngày nữa để so sánh." : "Record and analyze one more day to compare."}
              </p>
            )}
          </section>

          {points.length >= 2 && (
            <section className="progress-trends">
              <h2 className="progress-section-heading">{vi ? "Xu hướng qua từng ngày" : "Trends over time"}</h2>
              <div className="progress-chart-grid">
                <ProgressChart points={points} trend="pace" vi={vi} lang={lang} />
                <ProgressChart points={points} trend="fillers" vi={vi} lang={lang} />
                <ProgressChart points={points} trend="pauses" vi={vi} lang={lang} integer />
                <ProgressChart points={points} trend="coverage" vi={vi} lang={lang} />
              </div>
            </section>
          )}

          {aiLocked && points.length < 2 && (
            <section className="upsell-card progress-upsell">
              <div>
                <strong>{vi ? "Theo dõi tiến bộ qua từng ngày với Pro" : "Track progress day by day with Pro"}</strong>
                <p>{vi
                  ? "Gói miễn phí phân tích bản ghi đầu tiên. Pro phân tích mọi lần ghi để vẽ xu hướng tốc độ, từ đệm, ngắt quãng và so sánh Ngày 1 với Ngày 30."
                  : "The free plan analyses your first take. Pro analyses every take to chart pace, fillers and pauses and compare day 1 with day 30."}</p>
              </div>
              <Link className="button button-primary button-sm" href="/pricing">{vi ? "Xem Pro" : "See Pro"}</Link>
            </section>
          )}

          {focus?.next_focus && (
            <section className="card progress-focus">
              <span className="eyebrow">{vi ? "TRỌNG TÂM LẦN TỚI" : "NEXT FOCUS"}</span>
              <p>{focus.next_focus}</p>
            </section>
          )}
        </>
      )}
    </main>
  );
}
