import Link from "./ui/link";
import type { TakeTile as TakeTileData, TakesView } from "@/lib/journeys";
import { formatDuration, formatShortDate } from "@/lib/format";
import { TabBar } from "./ui/tab-bar";
import { CamFigure } from "./journeys-cam";
import { TakePreview } from "./take-preview";
import { JourneyBar, JourneyTitle } from "./journeys-head";
import { RevealText } from "./reveal-text";
import { dayHref, prepHref, weekTitle } from "./journeys-text";

/**
 * One take of a journey: its frame (the take's GIF, or the camera figure) with the day and the length, the
 * day's title and "Take 2, Nov 28".
 * It opens the recorded day. `prefix` picks the phone ("tk") or large-screen ("dj") classes.
 */
export function TakeTile({ journeyId, take, timezone, prefix }: { journeyId: string; take: TakeTileData; timezone: string; prefix: "tk" | "dj" }) {
  return (
    <li>
      <Link className={`${prefix}-take`} href={dayHref(journeyId, take.day_number)}>
        <span className={`cam ${prefix}-shot`} role="img" aria-label={`Day ${take.day_number}, take ${take.take_number}`}>
          {take.has_preview ? <TakePreview takeId={take.id} /> : <CamFigure fit="slice" />}
          <span className="over chip chip-over" style={{ left: "8px", bottom: "8px", gap: "8px" }}>
            <span>{`Day ${take.day_number}`}</span>
            {/* The length counts up as the tile comes in (motion.ts). */}
            <span className="m-count">{formatDuration(take.duration_ms)}</span>
          </span>
        </span>
        <span className={`${prefix}-name`}>{take.day_title}</span>
        <span className="caption">{`Take ${take.take_number}, ${formatShortDate(take.recorded_at, timezone)}`}</span>
      </Link>
    </li>
  );
}

/** "No takes yet." with the day that waits; without the action when no day is open. */
export function NoTakes({ journeyId, openDay, headingId }: { journeyId: string; openDay: number | null; headingId: string }) {
  return (
    <section className="slate is-studio stack m-lit" style={{ "--gap": "18px" }} aria-labelledby={headingId}>
      <h2 id={headingId} className="display d-m"><RevealText text="No takes yet." /></h2>
      {openDay !== null && <Link className="btn btn-air btn-lg btn-block m-sheen" href={prepHref(journeyId, openDay)}>{`Record Day ${openDay}`}</Link>}
    </section>
  );
}

/** Takes: every take of one journey on the phone, newest first, under the name of its week. */
export function JourneyTakesScreen({ view, takes }: { view: TakesView; takes: number }) {
  const { journey } = view;
  return (
    <div className="s30 phone only-phone">
      <JourneyBar journey={journey} takes={takes} />

      <main className="screen" style={{ "--gap": "22px", paddingTop: "6px" }}>
        <JourneyTitle journey={journey} view="takes" />

        {view.weeks.length > 0 ? (
          <div className="stack" style={{ "--gap": "26px" }}>
            {view.weeks.map((week) => (
              <section key={week.week_number} className="stack" style={{ "--gap": "12px" }} aria-labelledby={`tk-week-${week.week_number}`}>
                <h2 id={`tk-week-${week.week_number}`} className="title"><RevealText text={weekTitle(week)} /></h2>
                <ul className="tk-grid">
                  {week.takes.map((take) => <TakeTile key={take.id} journeyId={journey.id} take={take} timezone={view.timezone} prefix="tk" />)}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <NoTakes journeyId={journey.id} openDay={view.open_day} headingId="tk-none" />
        )}
      </main>

      <TabBar active="journeys" current="true" />
    </div>
  );
}
