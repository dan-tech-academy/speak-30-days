import Link from "./ui/link";
import type { JourneyDay, JourneysView } from "@/lib/journeys";
import { ProChip } from "./ui/chip";
import { TopNav } from "./ui/top-nav";
import { ArrowRightIcon, ChevronRightIcon, LockIcon } from "./ui/icons";
import type { JourneyScreens } from "./journeys-data";
import { JourneyChart, progressCharts } from "./journeys-chart";
import { RevealText } from "./reveal-text";
import { DeskJourneyPills } from "./journeys-desk-pills";
import { WeekStrip, dayFacts } from "./journeys-plan";
import { totalsCaptions } from "./journeys-progress";
import { NoTakes, TakeTile } from "./journeys-takes";
import { dayHref, newJourneyHref, prepHref, weekTitle } from "./journeys-text";

/**
 * A day of the current week in the large-screen plan. A day not open yet opens its Prep: on Free muted with the
 * lock ("Opens at midnight" on the next day), on Pro as an open day with the chevron.
 */
function DeskDayRow({ journeyId, day, isPro }: { journeyId: string; day: JourneyDay; isPro: boolean }) {
  const n = day.day_number;
  if (day.state === "done") {
    const [takes, length] = dayFacts(day);
    return (
      <li>
        <Link className="jr-day" href={dayHref(journeyId, n)}>
          <span className="jr-no is-done">{n}</span>
          <span className="stack grow" style={{ "--gap": "2px" }}>
            <span className="jr-name">{day.title}</span>
            <span className="row caption" style={{ "--gap": "12px" }}><span>{takes}</span><span>{length}</span></span>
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
  if (isPro) {
    return (
      <li>
        <Link href={prepHref(journeyId, n)} className="jr-day">
          <span className="jr-no">{n}</span>
          <span className="jr-name grow">{day.title}</span>
          <ChevronRightIcon className="faint" />
        </Link>
      </li>
    );
  }
  if (day.state === "midnight") {
    return (
      <li>
        <Link href={prepHref(journeyId, n)} className="jr-day">
          <span className="jr-no">{n}</span>
          <span className="stack grow" style={{ "--gap": "2px" }}>
            <span className="jr-name muted">{day.title}</span>
            <span className="caption">Opens at midnight</span>
          </span>
          <LockIcon className="faint" label="Locked" />
        </Link>
      </li>
    );
  }
  return (
    <li>
      <Link href={prepHref(journeyId, n)} className="jr-day">
        <span className="jr-no">{n}</span>
        <span className="jr-name muted grow">{day.title}</span>
        <LockIcon className="faint" label="Locked" />
      </Link>
    </li>
  );
}

/**
 * The large-screen Journeys page (DeskJourney): the pills of every journey, then the selected
 * journey's plan, its six charts and its takes, or the tile that starts a journey when there is none.
 * A finished journey (DeskJourneyFinished) has a check on its pill and lists its first week; its
 * Progress and Takes follow DeskJourney's sections, which that board does not reach.
 */
export function DeskJourneyScreen({
  list,
  screens,
  view,
  afterDelete,
}: {
  list: JourneysView;
  /** The selected journey; null when the person has no journey. */
  screens: Omit<JourneyScreens, "list"> | null;
  view: "" | "/progress" | "/takes";
  afterDelete: "refresh" | "list";
}) {
  const newHref = newJourneyHref(list.can_start_journey);
  return (
    <div className="s30 only-desk">
      <TopNav active="journeys">
        <ProChip />
      </TopNav>

      <main className="a-main stack dj-main" style={{ "--gap": "16px" }}>
        <h1 className="display" style={{ fontSize: "40px" }}><RevealText text="Journeys" /></h1>
        {screens ? (
          <DeskJourneyBody list={list} screens={screens} view={view} afterDelete={afterDelete} newHref={newHref} />
        ) : (
          <section className="slate is-studio a-tile dj-none m-lit" aria-labelledby="dj-none">
            <h2 id="dj-none" className="display a-tile-title"><RevealText text="Start your next journey." /></h2>
            <Link className="btn btn-air btn-lg a-tile-go m-sheen" href={newHref}>New journey</Link>
          </section>
        )}
      </main>
    </div>
  );
}

function DeskJourneyBody({
  list,
  screens,
  view,
  afterDelete,
  newHref,
}: {
  list: JourneysView;
  screens: Omit<JourneyScreens, "list">;
  view: "" | "/progress" | "/takes";
  afterDelete: "refresh" | "list";
  newHref: string;
}) {
  const { plan, progress, takes } = screens;
  const { journey } = plan;
  const finished = journey.status === "finished";
  // The day list shows the current week; a finished journey has none and lists its first week, as
  // DeskJourneyFinished draws it.
  const listedWeek = finished ? plan.weeks[0]?.week_number : plan.current_week;
  const shownWeek = plan.weeks.find((week) => week.week_number === listedWeek);
  const [takesCaption, minutesCaption] = totalsCaptions(plan.takes, plan.minutes);
  return (
    <div className="stack" style={{ "--gap": "28px" }}>
      <DeskJourneyPills
        journeys={list.journeys.map((item) => ({ id: item.id, name: item.name, finished: item.status === "finished" }))}
        selected={{ id: journey.id, name: journey.name, takes: plan.takes }}
        view={view}
        newHref={newHref}
        afterDelete={afterDelete}
      />

      <div className="dj-head">
        <div className="row wrap is-base" style={{ "--gap": "8px 14px" }}>
          <p className="num dj-count">{plan.recorded_days}<span style={{ color: "var(--ink-3)" }}>{`/${journey.days}`}</span></p>
          <p className="strong">days recorded</p>
        </div>
        <div className="dj-totals" aria-label={finished ? "Totals" : "Totals so far"}>
          <div className="stat" style={{ "--gap": "2px" }}><span className="stat-value">{plan.takes}</span><span className="caption">{takesCaption}</span></div>
          <div className="stat" style={{ "--gap": "2px" }}><span className="stat-value">{plan.minutes}</span><span className="caption">{minutesCaption}</span></div>
        </div>
      </div>

      <section className="stack" style={{ "--gap": "16px" }} aria-labelledby="dj-plan">
        <h2 id="dj-plan" className="display d-s">Plan</h2>
        {/* `is-long`: a journey longer than 30 days keeps its day list at its own height (app/styles/adapt/journeys.css). */}
        <div className={journey.days > 30 ? "a-cols dj-plan is-long" : "a-cols dj-plan"}>
          <div className="dj-weeks">
            {plan.weeks.map((week) => (
              <div key={week.week_number} className={week.week_number === listedWeek ? "dj-week is-now" : "dj-week"}>
                <div className="row between is-top"><h3 className="title">{weekTitle(week)}</h3><span className="small faint">{`${week.recorded}/${week.days.length}`}</span></div>
                <WeekStrip journeyId={journey.id} week={week} isPro={plan.is_pro} oneRow />
              </div>
            ))}
          </div>

          <div className="card dj-list">
            {shownWeek && (
              <ol className="dj-days" aria-label={`Week ${shownWeek.week_number} days`}>
                {shownWeek.days.map((day) => <DeskDayRow key={day.day_number} journeyId={journey.id} day={day} isPro={plan.is_pro} />)}
              </ol>
            )}
          </div>
        </div>
      </section>

      <section className="stack" style={{ "--gap": "16px" }} aria-labelledby="dj-progress">
        <h2 id="dj-progress" className="display d-s">Progress</h2>
        <div className="dj-charts">
          {progressCharts(progress, "desk").map((tile) => <JourneyChart key={tile.kind} tile={tile} />)}
        </div>
      </section>

      <section className="stack" style={{ "--gap": "16px" }} aria-labelledby="dj-takes">
        <h2 id="dj-takes" className="display d-s">Takes</h2>
        {takes.weeks.length > 0 ? (
          <div className="stack" style={{ "--gap": "24px" }}>
            {takes.weeks.map((week) => (
              <section key={week.week_number} className="stack" style={{ "--gap": "12px" }} aria-labelledby={`dj-week-${week.week_number}`}>
                <h3 id={`dj-week-${week.week_number}`} className="title"><RevealText text={weekTitle(week)} /></h3>
                <ul className="dj-grid">
                  {week.takes.map((take) => <TakeTile key={take.id} journeyId={journey.id} take={take} timezone={takes.timezone} prefix="dj" />)}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <NoTakes journeyId={journey.id} openDay={takes.open_day} headingId="dj-takes-none" />
        )}
      </section>
    </div>
  );
}
