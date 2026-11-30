/* The Today screen: Main and its states below 900px, DeskToday and its states from 900px, and Done
   after "Done for today", with the markup of their artboards. Rendered on the server; the three dots,
   the dialogs, the countdown and the reminder switch are the client islands of today-actions.tsx. */
import Link from "next/link";
import { formatHour } from "@/lib/format";
import type { TodayJourney, TodayView } from "@/lib/journeys";
import { AppBar } from "./ui/app-bar";
import { ProChip } from "./ui/chip";
import { CheckIcon, PlayIcon, PlusIcon } from "./ui/icons";
import { TabBar } from "./ui/tab-bar";
import { TopNav } from "./ui/top-nav";
import { JourneyOptions, MoreButton, OpensIn, ReminderSwitch, ScriptPrefetches, type OptionsJourney } from "./today-actions";
import { newJourneyHref, prepHref } from "./journeys-text";
import {
  dayLine,
  doneLine,
  doneTitle,
  greeting,
  recordLabel,
  scriptPrefetches,
  todayLayout,
  todayTakeHref,
} from "./today-view";

type WaitingJourney = Extract<TodayJourney, { state: "waiting" }>;
type LaterJourney = Exclude<TodayJourney, WaitingJourney>;

const isWaiting = (journey: TodayJourney): journey is WaitingJourney => journey.state === "waiting";

const SCREEN_STYLE = { "--gap": "14px", paddingTop: "6px", paddingBottom: "16px" } as const;

/** A journey that waits today, as a black tile (Main, and Done without the three dots). */
function WaitingTile({ journey, labelId, withOptions }: { journey: WaitingJourney; labelId: string; withOptions: boolean }) {
  const title = <h2 id={labelId} className="display d-m">{journey.name}</h2>;
  return (
    <section className="slate is-studio stack" style={{ "--gap": "18px" }} aria-labelledby={labelId}>
      <div className="stack" style={{ "--gap": "6px" }}>
        {withOptions ? (
          <div className="row between is-top" style={{ "--gap": "8px" }}>
            {title}
            <MoreButton journeyId={journey.id} name={journey.name} className="td-more" />
          </div>
        ) : title}
        <p className="muted" style={{ textWrap: "balance" }}>{dayLine(journey)}</p>
      </div>
      <Link className="btn btn-air btn-lg btn-block" href={prepHref(journey.id, journey.day_number)}>
        {recordLabel(journey.day_number)}
      </Link>
    </section>
  );
}

/**
 * A journey with nothing to record until midnight, as the white tile of Done: recorded today ("Day 9
 * done", the countdown and "Watch today's take"), or opening later with the countdown alone.
 */
function LaterTile({ journey, labelId }: { journey: LaterJourney; labelId: string }) {
  return (
    <section className="card stack" style={{ "--gap": "16px", padding: "22px" }} aria-labelledby={labelId}>
      <div className="stack" style={{ "--gap": "6px" }}>
        <h2 id={labelId} className="display d-m">{journey.name}</h2>
        {journey.state === "done" && (
          <p className="row muted" style={{ "--gap": "6px" }}>
            <CheckIcon style={{ marginLeft: "-3px", color: "var(--good-text)" }} />
            {doneLine(journey.day_number)}
          </p>
        )}
        <OpensIn dayNumber={journey.next_day_number} opensInMs={journey.opens_in_ms} />
      </div>
      {journey.state === "done" && (
        <Link
          className="row link dn-more"
          style={{ "--gap": "6px", alignSelf: "flex-start" }}
          href={todayTakeHref(journey.id, journey.day_number, journey.take_id)}
        >
          <PlayIcon style={{ marginLeft: "-5px" }} />
          {"Watch today's take"}
        </Link>
      )}
    </section>
  );
}

/** Main, MainEmpty, MainMenu and MainDelete. */
function MainScreen({ view, rootClassName, options }: { view: TodayView; rootClassName: string; options: OptionsJourney[] }) {
  const newHref = newJourneyHref(view.can_start_journey);
  return (
    <div className={rootClassName}>
      <JourneyOptions journeys={options}>
        <AppBar brandHref="/today">
          <ProChip />
        </AppBar>

        <main className="screen" style={SCREEN_STYLE}>
          <h1 className="display d-l">{greeting(view.name)}</h1>

          {view.journeys.length > 0 ? (
            <div className="stack" style={{ "--gap": "14px" }}>
              {view.journeys.map((journey, index) => isWaiting(journey) ? (
                <WaitingTile key={journey.id} journey={journey} labelId={`journey-${index + 1}`} withOptions />
              ) : (
                <LaterTile key={journey.id} journey={journey} labelId={`journey-${index + 1}`} />
              ))}

              <Link className="btn btn-line btn-block" href={newHref}>
                <PlusIcon />
                New journey
              </Link>
            </div>
          ) : (
            <section className="slate is-studio stack" style={{ "--gap": "18px" }} aria-labelledby="journey-none">
              <h2 id="journey-none" className="display d-m">Start your next journey.</h2>
              <Link className="btn btn-air btn-lg btn-block" href={newHref}>New journey</Link>
            </section>
          )}
        </main>

        <TabBar active="today" />
      </JourneyOptions>
    </div>
  );
}

/** DeskToday, DeskTodayEmpty, DeskTodayMenu and DeskTodayDelete. They draw journeys that wait, or none. */
function DeskTodayScreen({ view, journeys, options }: { view: TodayView; journeys: WaitingJourney[]; options: OptionsJourney[] }) {
  const newHref = newJourneyHref(view.can_start_journey);
  return (
    <div className="s30 only-desk">
      <div className="dt-page">
        <JourneyOptions journeys={options} center>
          <TopNav active="today">
            <ProChip />
          </TopNav>

          <main className="a-main stack dt-main" style={{ "--gap": "24px" }}>
            <h1 className="display" style={{ fontSize: "40px" }}>{greeting(view.name)}</h1>

            {journeys.length > 0 ? (
              <div className="stack" style={{ "--gap": "24px" }}>
                <div className="dt-tiles">
                  {journeys.map((journey, index) => (
                    <section key={journey.id} className="slate is-studio a-tile" aria-labelledby={`dt-${index + 1}`}>
                      <MoreButton journeyId={journey.id} name={journey.name} className="a-tile-more" />
                      <div className="stack" style={{ "--gap": "16px" }}>
                        <h2 id={`dt-${index + 1}`} className="display a-tile-title">{journey.name}</h2>
                        <p className="lead dt-day">{dayLine(journey)}</p>
                      </div>
                      <Link className="btn btn-air btn-lg a-tile-go" href={prepHref(journey.id, journey.day_number)}>
                        {recordLabel(journey.day_number)}
                      </Link>
                    </section>
                  ))}
                </div>

                <Link className="btn btn-line dt-new" href={newHref}>
                  <PlusIcon />
                  New journey
                </Link>
              </div>
            ) : (
              <div className="dt-tiles">
                <section className="slate is-studio a-tile" aria-labelledby="dt-none">
                  <h2 id="dt-none" className="display a-tile-title">Start your next journey.</h2>
                  <Link className="btn btn-air btn-lg a-tile-go" href={newHref}>New journey</Link>
                </section>
              </div>
            )}
          </main>
        </JourneyOptions>
      </div>
    </div>
  );
}

/** Done: drawn for the phone only, so it sits in the centred phone column on large screens. */
function DoneScreen({ view }: { view: TodayView }) {
  return (
    <div className="s30 phone phone-column">
      <AppBar brandHref="/today">
        <ProChip />
      </AppBar>

      <main className="screen" style={SCREEN_STYLE}>
        <h1 className="display d-l">{doneTitle(view.name)}</h1>

        {view.journeys.map((journey, index) => isWaiting(journey) ? (
          <WaitingTile key={journey.id} journey={journey} labelId={`journey-${index + 1}`} withOptions={false} />
        ) : (
          <LaterTile key={journey.id} journey={journey} labelId={`journey-${index + 1}`} />
        ))}

        <ReminderSwitch enabled={view.reminder.enabled} label={`Remind me at ${formatHour(view.reminder.hour)}`} />
      </main>

      <TabBar active="today" />
    </div>
  );
}

/** The /today screen for the loaded view; `doneJourneyId` is the journey that "Done for today" came from. */
export function Today({ view, doneJourneyId }: { view: TodayView; doneJourneyId: string | undefined }) {
  const layout = todayLayout(view.journeys, doneJourneyId);
  const options = view.journeys.map(({ id, name, takes }) => ({ id, name, takes }));
  return (
    <>
      <ScriptPrefetches days={scriptPrefetches(view.journeys)} />
      {layout === "done-column" && <DoneScreen view={view} />}
      {layout === "main-column" && <MainScreen view={view} rootClassName="s30 phone phone-column" options={options} />}
      {layout === "main-and-desk" && (
        <>
          <MainScreen view={view} rootClassName="s30 phone only-phone" options={options} />
          <DeskTodayScreen view={view} journeys={view.journeys.filter(isWaiting)} options={options} />
        </>
      )}
    </>
  );
}
