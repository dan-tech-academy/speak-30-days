import Link from "./ui/link";
import { RevealText } from "./reveal-text";
import { ChevronLeftIcon, LockIcon } from "./ui/icons";
import { SessionBar } from "./ui/session-bar";

/**
 * Prep of a day that opens at midnight (PrepLocked below 900px, DeskPrepLocked from 900px): the
 * day's title and a black tile that sends the person to the day they can record now. It has no
 * script and no step rundown.
 */
export function SessionPrepLocked({
  journeyId,
  dayNumber,
  days,
  title,
  openDayNumber,
}: {
  journeyId: string;
  dayNumber: number;
  /** The journey's length ("Day 10 of 30"). */
  days: number;
  title: string;
  /** The day to record now ("Record Day 9"): today's day, or the day before once a new day was recorded today. */
  openDayNumber: number;
}) {
  const dayLabel = `Day ${dayNumber} of ${days}`;
  const openHref = `/journeys/${journeyId}/day/${openDayNumber}/prep`;
  const action = `Record Day ${openDayNumber}`;
  return (
    <>
      <div className="s30 phone only-phone">
        <SessionBar backHref="/today" backLabel="Today" label={dayLabel} />

        <main className="screen" style={{ "--gap": "28px", paddingTop: "26px" }}>
          <h1 className="display d-l"><RevealText text={title} /></h1>

          <section className="slate is-studio stack m-lit" style={{ "--gap": "18px" }} aria-labelledby="pl-title">
            <h2 id="pl-title" className="display d-m pl-when"><LockIcon />Opens at midnight.</h2>
            <Link className="btn btn-air btn-lg btn-block m-sheen" href={openHref}>{action}</Link>
          </section>
        </main>
      </div>

      <div className="s30 only-desk">
        <div className="dpl-page">
          <header className="dpl-top">
            <Link className="btn btn-quiet btn-sm" href="/today"><ChevronLeftIcon className="is-s" />Today</Link>
            <span className="label">{dayLabel}</span>
          </header>

          <main className="a-main stack dpl-main" style={{ "--gap": "24px" }}>
            <h1 className="display dpl-title"><RevealText text={title} /></h1>
            <div className="dpl-tiles">
              <section className="slate is-studio a-tile m-lit" aria-labelledby="dpl-when">
                <h2 id="dpl-when" className="display a-tile-title dpl-when"><LockIcon />Opens at midnight.</h2>
                <Link className="btn btn-air btn-lg a-tile-go m-sheen" href={openHref}>{action}</Link>
              </section>
            </div>
          </main>
        </div>
      </div>
    </>
  );
}
