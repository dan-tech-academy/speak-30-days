import Link from "./ui/link";
import type { CSSProperties } from "react";
import type { JourneyDay, JourneyView, JourneyWeek } from "@/lib/journeys";
import { formatDuration } from "@/lib/format";
import { TabBar } from "./ui/tab-bar";
import { ArrowRightIcon, CheckIcon, ChevronRightIcon, LockIcon } from "./ui/icons";
import { JourneyBar, JourneyTitle } from "./journeys-head";
import { countLabel, dayHref, prepHref, weekTitle } from "./journeys-text";

/**
 * One day of a week strip: a recorded day opens its takes, today's day opens Prep, the rest are locked.
 * `column` is its place in the strip, the order in which the motion layer brings the days in.
 */
export function DayCell({ journeyId, day, column }: { journeyId: string; day: JourneyDay; column: number }) {
  const n = day.day_number;
  const order = { "--c": column } as CSSProperties;
  if (day.state === "done") {
    return (
      <Link className="cell is-done" href={dayHref(journeyId, n)} aria-label={`Day ${n}, recorded`} style={order}>
        {n}
        <CheckIcon />
      </Link>
    );
  }
  if (day.state === "today") {
    return (
      <Link className="cell is-today" href={prepHref(journeyId, n)} aria-label={`Day ${n}, today`} style={order}>
        {n}
        <span className="tally"></span>
      </Link>
    );
  }
  return <span className="cell is-locked" aria-label={`Day ${n}, locked`} style={order}>{n}</span>;
}

/**
 * The strip of a week's days. The large screen sets a week longer than 7 days on one row, as it draws the 9 days of
 * week 4. The weeks' days ripple in one week after another (`--w`), each from its first day to its last.
 */
export function WeekStrip({ journeyId, week, oneRow = false }: { journeyId: string; week: JourneyWeek; oneRow?: boolean }) {
  const style = {
    "--w": week.week_number - 1,
    ...(oneRow && week.days.length !== 7 ? { gridTemplateColumns: `repeat(${week.days.length}, minmax(0, 1fr))`, gap: "5px" } : {}),
  } as CSSProperties;
  return (
    <div className="strip" style={style}>
      {week.days.map((day, column) => <DayCell key={day.day_number} journeyId={journeyId} day={day} column={column} />)}
    </div>
  );
}

/** "2 takes" and "01:31" under a recorded day. */
export function dayFacts(day: JourneyDay): [string, string] {
  return [countLabel(day.takes, "take"), formatDuration(day.length_ms)];
}

/** A day of the current week on the phone: recorded, today, opening at midnight, or locked. */
function DayRow({ journeyId, day }: { journeyId: string; day: JourneyDay }) {
  const n = day.day_number;
  if (day.state === "done") {
    const [takes, length] = dayFacts(day);
    return (
      <li>
        <Link className="jr-day" href={dayHref(journeyId, n)}>
          <span className="jr-no is-done">{n}</span>
          <span className="stack grow" style={{ "--gap": "2px" }}>
            <span className="jr-name">{day.title}</span>
            <span className="row" style={{ "--gap": "10px" }}><span className="caption">{takes}</span><span className="caption">{length}</span></span>
          </span>
          <ChevronRightIcon className="faint" />
        </Link>
      </li>
    );
  }
  if (day.state === "today") {
    return (
      <li>
        <Link className="jr-day is-today" href={prepHref(journeyId, n)}>
          <span className="jr-no is-today">{n}</span>
          <span className="stack grow" style={{ "--gap": "2px" }}>
            <span className="jr-name">{day.title}</span>
            <span className="caption jr-now">Today</span>
          </span>
          <ArrowRightIcon style={{ color: "var(--accent-text)" }} />
        </Link>
      </li>
    );
  }
  if (day.state === "midnight") {
    return (
      <li>
        <div className="jr-day">
          <span className="jr-no">{n}</span>
          <span className="stack grow" style={{ "--gap": "2px" }}>
            <span className="jr-name muted">{day.title}</span>
            <span className="caption">Opens at midnight</span>
          </span>
          <LockIcon className="faint" label="Locked" />
        </div>
      </li>
    );
  }
  return (
    <li>
      <div className="jr-day is-short">
        <span className="jr-no">{n}</span>
        <span className="jr-name muted grow">{day.title}</span>
        <LockIcon className="faint" label="Locked" />
      </div>
    </li>
  );
}

/**
 * The weeks of a finished journey on the phone (JourneyFinished): every week complete, its count at the
 * first line of its title, and no day list.
 */
function FinishedWeeks({ view }: { view: JourneyView }) {
  return view.weeks.map((week) => {
    const title = weekTitle(week);
    return (
      <section key={week.week_number} className="card stack m-scroll" style={{ "--gap": "12px", padding: "18px 20px" }} aria-label={title}>
        <div className="row between is-top">
          <h2 className="title">{title}</h2>
          <span className="small faint jr-count">{`${week.recorded}/${week.days.length}`}</span>
        </div>
        <WeekStrip journeyId={view.journey.id} week={week} />
      </section>
    );
  });
}

/*
 * On the phone the count beside a week title is centred on the title, and aligned to its first line
 * when the title is long enough to wrap on a narrow phone, as the artboard draws "Week 4: Persuade
 * and look back" (30 characters) against the one-line titles of weeks 1 to 3 (26 at most).
 */
const WRAPPING_TITLE = 28;

/** Journey: the plan of one journey on the phone (JourneyFinished once every day is recorded). */
export function JourneyPlanScreen({ view }: { view: JourneyView }) {
  const { journey } = view;
  return (
    <div className="s30 phone only-phone">
      <JourneyBar journey={journey} takes={view.takes} />

      <main className="screen" style={{ "--gap": "14px", paddingTop: "6px" }}>
        <JourneyTitle journey={journey} view="plan" />

        <section className="card stack" style={{ "--gap": "12px", padding: "18px 20px" }} aria-label="Journey summary">
          <div className="row is-base" style={{ "--gap": "10px" }}>
            <p className="num" style={{ fontSize: "52px" }}>{view.recorded_days}<span style={{ color: "var(--ink-3)" }}>{`/${journey.days}`}</span></p>
            <p className="title">days recorded</p>
          </div>
        </section>

        {journey.status === "finished" ? <FinishedWeeks view={view} /> : view.weeks.map((week) => {
          const title = weekTitle(week);
          return (
            // A week below the window rises in as it scrolls into view, its days rippling in then (m-scroll).
            <section
              key={week.week_number}
              className="card stack m-scroll"
              style={{ "--gap": "12px", padding: "18px 20px" }}
              aria-labelledby={`week-${week.week_number}`}
            >
              <div className={title.length >= WRAPPING_TITLE ? "row between is-top" : "row between"}>
                <h2 id={`week-${week.week_number}`} className="title">{title}</h2>
                <span className="small faint jr-count">{`${week.recorded}/${week.days.length}`}</span>
              </div>
              <WeekStrip journeyId={journey.id} week={week} />
              {week.week_number === view.current_week && (
                <ol className="jr-days">
                  {week.days.map((day) => <DayRow key={day.day_number} journeyId={journey.id} day={day} />)}
                </ol>
              )}
            </section>
          );
        })}
      </main>

      <TabBar active="journeys" current="true" />
    </div>
  );
}
