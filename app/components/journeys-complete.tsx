import Link from "./ui/link";
import type { ReactNode } from "react";
import type { CompleteView } from "@/lib/journeys";
import type { PaceVerdict } from "@/lib/pace";
import { formatDuration } from "@/lib/format";
import { AppBar } from "./ui/app-bar";
import { ProChip } from "./ui/chip";
import { TabBar } from "./ui/tab-bar";
import { TopNav } from "./ui/top-nav";
import { ArrowRightIcon } from "./ui/icons";
import { RevealText } from "./reveal-text";
import { CamFigure } from "./journeys-cam";
import { TakePreview } from "./take-preview";
import { totalsCaptions } from "./journeys-progress";
import { UNKNOWN, perMinute, rating } from "./journeys-share";
import { ShareCardSheet } from "./journeys-share-sheet";

/** "14% slow", "9% fast", "on target". */
export function paceText(verdict: PaceVerdict | null): string {
  if (!verdict) return UNKNOWN;
  return verdict.kind === "on_target" ? "on target" : `${verdict.percent}% ${verdict.kind}`;
}

function whole(value: number | null): string {
  return value === null ? UNKNOWN : String(value);
}

/** The share card sheet's content, the same on both layouts. */
export type ShareSheetProps = {
  /** The card itself (ShareCardScreen). */
  card: ReactNode;
  /** The preview's accessible description. */
  description: string;
  fileName: string;
};

type CompleteProps = { view: CompleteView; newHref: string; share: ShareSheetProps };

/** "From Day 1 to Day 30": each measure on day 1 and on the last day. */
function deltaRows(view: CompleteView): Array<[measure: string, was: string, now: string]> {
  return [
    ["Filler words a minute", perMinute(view.fillers_per_minute.first), perMinute(view.fillers_per_minute.last)],
    ["Pace", paceText(view.pace.first), paceText(view.pace.last)],
    ["Long pauses", whole(view.long_pauses.first), whole(view.long_pauses.last)],
    ["Confidence (self-rated)", rating(view.confidence.first), rating(view.confidence.last)],
  ];
}

/** The 30 ticks of the recorded days, the last one in the accent. They rise in order (`--i` of `--n`). */
function DayTicks({ view }: { view: CompleteView }) {
  const last = view.journey.days;
  return (
    <div className="cp-days m-in-2" style={{ "--n": last }} role="img" aria-label={`${view.recorded_days} of ${last} days recorded`}>
      {Array.from({ length: last }, (_, index) => <i key={index} className={index === last - 1 ? "is-last" : ""} style={{ "--i": index }}></i>)}
    </div>
  );
}

/** "You finished Explain code on camera.", word by word, the name kept on one line. */
function FinishedTitle({ name }: { name: string }) {
  return (
    <>
      <RevealText text="You finished" />{" "}
      <span style={{ whiteSpace: "nowrap" }}><RevealText text={`${name}.`} start={2} /></span>
    </>
  );
}

/** The table of the four measures from day 1 to the last day. */
function DeltaSection({ view, titleId }: { view: CompleteView; titleId: string }) {
  const last = view.journey.days;
  return (
    <section className="stack m-in-4 m-scroll" style={{ "--gap": "14px" }} aria-labelledby={titleId}>
      <h2 id={titleId} className="display d-s">{`From Day 1 to Day ${last}`}</h2>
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
          {deltaRows(view).map(([measure, was, now], row) => (
            <tr key={measure} style={{ "--r": row }}>
              <th scope="row">{measure}</th>
              <td className="was">{was}</td>
              <td className="to"><ArrowRightIcon className="is-s" /></td>
              <td className="now">{now}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** The two totals, value first: "37 takes", "44 minutes on camera". */
function Totals({ view }: { view: CompleteView }) {
  const [takesCaption, minutesCaption] = totalsCaptions(view.takes, view.minutes);
  return (
    <section className="card m-in-4 m-scroll" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "12px", padding: "18px 20px" }} aria-label="Journey totals">
      <div className="stat" style={{ "--gap": "2px" }}><span className="stat-value">{view.takes}</span><span className="stat-note">{takesCaption}</span></div>
      <div className="stat" style={{ "--gap": "2px" }}><span className="stat-value">{view.minutes}</span><span className="stat-note">{minutesCaption}</span></div>
    </section>
  );
}

/** The day 1 and last-day frames, with their lengths and the take whose GIF they show, when it has one. */
function takeEnds(view: CompleteView): Array<{ day: number; length: string; preview: string | null }> {
  const preview = (take: CompleteView["first_take"]) => (take?.has_preview ? take.take_id : null);
  return [
    { day: 1, length: formatDuration(view.first_take?.duration_ms), preview: preview(view.first_take) },
    { day: view.journey.days, length: formatDuration(view.last_take?.duration_ms), preview: preview(view.last_take) },
  ];
}

/**
 * Complete on the phone: a finished journey, from day 1 to the last day (Complete, CompleteShare). It
 * arrives softly, in reading order: the count and the line, the day ticks, the two frames, then the rest.
 */
export function CompleteScreen({ view, newHref, share }: CompleteProps) {
  const { journey } = view;
  const last = journey.days;
  return (
    <div className="s30 phone only-phone">
      <AppBar brandHref="/today">
        <ProChip />
      </AppBar>

      <main className="screen" style={{ "--gap": "24px", paddingTop: "6px" }}>
        <section className="slate is-studio stack m-lit" style={{ "--gap": "20px", padding: "24px 22px 22px" }} aria-labelledby="done-title">
          <div className="stack m-in" style={{ "--gap": "10px" }}>
            <p className="num" style={{ fontSize: "92px" }}>{view.recorded_days}<span style={{ color: "var(--ink-3)" }}>{`/${last}`}</span></p>
            <h1 id="done-title" className="display d-s"><FinishedTitle name={journey.name} /></h1>
          </div>
          <DayTicks view={view} />
        </section>

        <section className="grid-2 m-in-3 m-ends" style={{ "--gap": "10px" }} aria-label={`Day 1 and Day ${last}`}>
          {takeEnds(view).map(({ day, length, preview }) => (
            <div key={day} className="cam" style={{ aspectRatio: "4 / 5" }}>
              {preview ? <TakePreview takeId={preview} /> : <CamFigure fit="slice" />}
              <span className="over chip chip-over" style={{ left: "10px", bottom: "10px", gap: "8px" }}>
                <span>{`Day ${day}`}</span>
                <span>{length}</span>
              </span>
            </div>
          ))}
        </section>

        <DeltaSection view={view} titleId="delta-title" />

        <Totals view={view} />

        <div className="stack m-in-4" style={{ "--gap": "10px" }}>
          <ShareCardSheet layout="phone" {...share} />
          <Link className="btn btn-line btn-lg btn-block" href={newHref}>Start a new journey</Link>
        </div>
      </main>

      <TabBar active="today" />
    </div>
  );
}

/**
 * Complete on a large screen (DeskComplete, DeskCompleteShare): the black tile across the page, then the
 * day 1 and last-day frames beside the measures, the totals and the actions. It arrives as the phone's does.
 */
export function DeskCompleteScreen({ view, newHref, share }: CompleteProps) {
  const { journey } = view;
  const last = journey.days;
  return (
    <div className="s30 only-desk">
      <div className="dcp-page">
        <TopNav active="today">
          <ProChip />
        </TopNav>

        <main className="a-main stack" style={{ "--gap": "24px" }}>
          <section className="slate is-studio dcp-hero m-lit" aria-labelledby="dcp-title">
            <div className="stack m-in" style={{ "--gap": "12px" }}>
              <p className="num dcp-num">{view.recorded_days}<span style={{ color: "var(--ink-3)" }}>{`/${last}`}</span></p>
              <h1 id="dcp-title" className="display dcp-title"><FinishedTitle name={journey.name} /></h1>
            </div>
            <DayTicks view={view} />
          </section>

          <div className="a-cols dcp-cols">
            <section className="grid-2 m-in-3 m-ends" style={{ "--gap": "12px" }} aria-label={`Day 1 and Day ${last}`}>
              {takeEnds(view).map(({ day, length, preview }) => (
                <div key={day} className="cam" style={{ aspectRatio: "4 / 5", borderRadius: "24px" }}>
                  {preview ? <TakePreview takeId={preview} /> : <CamFigure fit="slice" />}
                  <span className="over chip chip-over" style={{ left: "14px", bottom: "14px", gap: "8px", minHeight: "30px" }}>
                    <span>{`Day ${day}`}</span>
                    <span>{length}</span>
                  </span>
                </div>
              ))}
            </section>

            <div className="stack" style={{ "--gap": "24px" }}>
              {/* The phone layout on the same page already uses "delta-title". */}
              <DeltaSection view={view} titleId="dcp-delta-title" />

              <Totals view={view} />

              <div className="stack m-in-4" style={{ "--gap": "10px" }}>
                <ShareCardSheet layout="desk" {...share} />
                <Link className="btn btn-line btn-lg btn-block" href={newHref}>Start a new journey</Link>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
