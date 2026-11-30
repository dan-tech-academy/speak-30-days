import Link from "next/link";
import type { CompleteView } from "@/lib/journeys";
import type { PaceVerdict } from "@/lib/pace";
import { formatDuration } from "@/lib/format";
import { AppBar } from "./ui/app-bar";
import { ProChip } from "./ui/chip";
import { TabBar } from "./ui/tab-bar";
import { ArrowRightIcon, ShareIcon } from "./ui/icons";
import { CamFigure } from "./journeys-cam";
import { totalsCaptions } from "./journeys-progress";

/** "–" where the first or last day has no analysis or rating. */
const UNKNOWN = "–";

/** Filler words a minute with one decimal: "4.8". */
export function perMinute(value: number | null): string {
  return value === null ? UNKNOWN : value.toFixed(1);
}

/** "14% slow", "9% fast", "on target". */
export function paceText(verdict: PaceVerdict | null): string {
  if (!verdict) return UNKNOWN;
  return verdict.kind === "on_target" ? "on target" : `${verdict.percent}% ${verdict.kind}`;
}

function whole(value: number | null): string {
  return value === null ? UNKNOWN : String(value);
}

/** Complete: a finished journey, from day 1 to the last day. Drawn for the phone only. */
export function CompleteScreen({ view, newHref, shareHref }: { view: CompleteView; newHref: string; shareHref: string }) {
  const { journey } = view;
  const last = journey.days;
  const [takesCaption, minutesCaption] = totalsCaptions(view.takes, view.minutes);
  const rows: Array<[string, string, string]> = [
    ["Filler words a minute", perMinute(view.fillers_per_minute.first), perMinute(view.fillers_per_minute.last)],
    ["Pace", paceText(view.pace.first), paceText(view.pace.last)],
    ["Long pauses", whole(view.long_pauses.first), whole(view.long_pauses.last)],
    ["Confidence (self-rated)", whole(view.confidence.first), whole(view.confidence.last)],
  ];
  return (
    <div className="s30 phone phone-column">
      <AppBar brandHref="/today">
        <ProChip />
      </AppBar>

      <main className="screen" style={{ "--gap": "24px", paddingTop: "6px" }}>
        <section className="slate is-studio stack" style={{ "--gap": "20px", padding: "24px 22px 22px" }} aria-labelledby="done-title">
          <div className="stack" style={{ "--gap": "10px" }}>
            <p className="num" style={{ fontSize: "92px" }}>{view.recorded_days}<span style={{ color: "var(--ink-3)" }}>{`/${last}`}</span></p>
            <h1 id="done-title" className="display d-s">You finished <span style={{ whiteSpace: "nowrap" }}>{`${journey.name}.`}</span></h1>
          </div>
          <div className="cp-days" role="img" aria-label={`${view.recorded_days} of ${last} days recorded`}>
            {Array.from({ length: last }, (_, index) => <i key={index} className={index === last - 1 ? "is-last" : ""}></i>)}
          </div>
        </section>

        <section className="grid-2" style={{ "--gap": "10px" }} aria-label={`Day 1 and Day ${last}`}>
          {[{ day: 1, take: view.first_take }, { day: last, take: view.last_take }].map(({ day, take }) => (
            <div key={day} className="cam" style={{ aspectRatio: "4 / 5" }}>
              <CamFigure fit="slice" />
              <span className="over chip chip-over" style={{ left: "10px", bottom: "10px", gap: "8px" }}>
                <span>{`Day ${day}`}</span>
                <span>{formatDuration(take?.duration_ms)}</span>
              </span>
            </div>
          ))}
        </section>

        <section className="stack" style={{ "--gap": "14px" }} aria-labelledby="delta-title">
          <h2 id="delta-title" className="display d-s">{`From Day 1 to Day ${last}`}</h2>
          <table className="cp-delta">
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">Measure</span></th>
                <th scope="col" style={{ width: "74px" }}>Day 1</th>
                <th scope="col" className="to" style={{ width: "30px" }}></th>
                <th scope="col" style={{ width: "92px" }}>{`Day ${last}`}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([measure, was, now]) => (
                <tr key={measure}>
                  <th scope="row">{measure}</th>
                  <td className="was">{was}</td>
                  <td className="to"><ArrowRightIcon className="is-s" /></td>
                  <td className="now">{now}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "12px", padding: "18px 20px" }} aria-label="Journey totals">
          <div className="stat" style={{ "--gap": "2px" }}><span className="stat-value">{view.takes}</span><span className="stat-note">{takesCaption}</span></div>
          <div className="stat" style={{ "--gap": "2px" }}><span className="stat-value">{view.minutes}</span><span className="stat-note">{minutesCaption}</span></div>
        </section>

        <div className="stack" style={{ "--gap": "10px" }}>
          <Link className="btn btn-air btn-lg btn-block" href={shareHref}><ShareIcon />Make a share card</Link>
          <Link className="btn btn-line btn-lg btn-block" href={newHref}>Start a new journey</Link>
        </div>
      </main>

      <TabBar active="today" />
    </div>
  );
}
