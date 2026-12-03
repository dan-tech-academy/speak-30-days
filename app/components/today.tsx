/* The Today screen with the markup of its artboards: Main and its states below 900px and DeskToday and
   its states from 900px, or Done and DeskDone after "Done for today". Rendered on the server; the three
   dots, the dialogs, the countdown and the reminder row are the client islands of today-actions.tsx.
   Each journey's tile carries `data-journey-id`, so a delete folds it away before the screen loads again. */
import Link from "./ui/link";
import type { TodayJourney, TodayView } from "@/lib/journeys";
import { Celebrate } from "./celebrate";
import { RevealText } from "./reveal-text";
import { AppBar } from "./ui/app-bar";
import { ProChip } from "./ui/chip";
import { CheckIcon, ChevronRightIcon, PlayIcon, PlusIcon } from "./ui/icons";
import { TabBar } from "./ui/tab-bar";
import { TopNav } from "./ui/top-nav";
import {
  JourneyOptions,
  MoreButton,
  OpensIn,
  ReminderRow,
  ReminderSettings,
  ScriptPrefetches,
  type OptionsJourney,
} from "./today-actions";
import { newJourneyHref, prepHref } from "./journeys-text";
import {
  dayLine,
  doneLine,
  doneTitle,
  greeting,
  recordLabel,
  recordNowLabel,
  scriptPrefetches,
  todayLayout,
  todayTakeHref,
} from "./today-view";

type WaitingJourney = Extract<TodayJourney, { state: "waiting" }>;
type LaterJourney = Exclude<TodayJourney, WaitingJourney>;

const isWaiting = (journey: TodayJourney): journey is WaitingJourney => journey.state === "waiting";

const SCREEN_STYLE = { "--gap": "14px", paddingTop: "6px", paddingBottom: "16px" } as const;

/** Classes with an extra one appended, such as the entrance of a screen that arrives. */
const classes = (base: string, extra: string | undefined) => (extra ? `${base} ${extra}` : base);

/** A journey that waits today, as a phone's black tile (Main; Done draws it without the three dots). */
function WaitingTile({ journey, labelId, withOptions, className }: {
  journey: WaitingJourney;
  labelId: string;
  withOptions: boolean;
  className?: string;
}) {
  const title = <h2 id={labelId} className="display d-m">{journey.name}</h2>;
  return (
    <section className={classes("slate is-studio stack m-lit", className)} style={{ "--gap": "18px" }} aria-labelledby={labelId} data-journey-id={journey.id}>
      <div className="stack" style={{ "--gap": "6px" }}>
        {withOptions ? (
          <div className="row between is-top" style={{ "--gap": "8px" }}>
            {title}
            <MoreButton journeyId={journey.id} name={journey.name} className="td-more" />
          </div>
        ) : title}
        <p className="muted" style={{ textWrap: "balance" }}>{dayLine(journey)}</p>
      </div>
      <Link className="btn btn-air btn-lg btn-block m-sheen" href={prepHref(journey.id, journey.day_number)}>
        {recordLabel(journey.day_number)}
      </Link>
    </section>
  );
}

/**
 * On Pro, which records any day, the next day's Prep in the countdown's place: "Record Day 10 now" in the
 * countdown's text (`lead` on the large-screen tile) with the tile's link look.
 */
function RecordNow({ journey, lead = false }: { journey: LaterJourney; lead?: boolean }) {
  return (
    <Link
      className={lead ? "row lead link dn-more" : "row link dn-more"}
      style={{ "--gap": "4px", alignSelf: "flex-start" }}
      href={prepHref(journey.id, journey.next_day_number)}
    >
      {recordNowLabel(journey.next_day_number)}
      <ChevronRightIcon />
    </Link>
  );
}

/**
 * A journey with nothing to record until midnight, as the phone's white tile of Done: recorded today
 * ("Day 9 done", the countdown and "Watch today's take"), or opening later with the countdown alone.
 * On Pro the next day is a link instead of a countdown.
 */
function LaterTile({ journey, labelId, isPro, className }: { journey: LaterJourney; labelId: string; isPro: boolean; className?: string }) {
  return (
    <section className={classes("card stack", className)} style={{ "--gap": "16px", padding: "22px" }} aria-labelledby={labelId} data-journey-id={journey.id}>
      <div className="stack" style={{ "--gap": "6px" }}>
        <h2 id={labelId} className="display d-m">{journey.name}</h2>
        {journey.state === "done" && (
          <p className="row muted" style={{ "--gap": "6px" }}>
            <CheckIcon className="m-check" style={{ marginLeft: "-3px", color: "var(--good-text)" }} />
            {doneLine(journey.day_number)}
          </p>
        )}
        {isPro
          ? <RecordNow journey={journey} />
          : <OpensIn className="muted" dayNumber={journey.next_day_number} opensInMs={journey.opens_in_ms} />}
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

/** A journey that waits today, as a large screen's black tile (DeskToday; DeskDone draws it without the three dots). */
function DeskWaitingTile({ journey, labelId, withOptions }: { journey: WaitingJourney; labelId: string; withOptions: boolean }) {
  return (
    <section className="slate is-studio a-tile m-lit" aria-labelledby={labelId} data-journey-id={journey.id}>
      {withOptions && <MoreButton journeyId={journey.id} name={journey.name} className="a-tile-more" />}
      <div className="stack" style={{ "--gap": "16px" }}>
        <h2 id={labelId} className="display a-tile-title">{journey.name}</h2>
        <p className="lead dt-day">{dayLine(journey)}</p>
      </div>
      <Link className="btn btn-air btn-lg a-tile-go m-sheen" href={prepHref(journey.id, journey.day_number)}>
        {recordLabel(journey.day_number)}
      </Link>
    </section>
  );
}

/**
 * A journey with nothing to record until midnight, as DeskDone's white tile: recorded today, or opening
 * later with the countdown alone. DeskToday uses it too, since no other large-screen board draws one.
 * On Pro the next day is a link instead of a countdown.
 */
function DeskLaterTile({ journey, labelId, isPro }: { journey: LaterJourney; labelId: string; isPro: boolean }) {
  return (
    <section className="card a-tile" aria-labelledby={labelId} data-journey-id={journey.id}>
      <div className="stack" style={{ "--gap": "16px" }}>
        <h2 id={labelId} className="display a-tile-title">{journey.name}</h2>
        <div className="stack" style={{ "--gap": "6px" }}>
          {journey.state === "done" && (
            <p className="lead ddn-done">
              <CheckIcon className="m-check" />
              {doneLine(journey.day_number)}
            </p>
          )}
          {isPro
            ? <RecordNow journey={journey} lead />
            : <OpensIn className="lead" dayNumber={journey.next_day_number} opensInMs={journey.opens_in_ms} />}
        </div>
      </div>
      {journey.state === "done" && (
        <Link
          className="row link dn-more ddn-watch"
          style={{ "--gap": "6px" }}
          href={todayTakeHref(journey.id, journey.day_number, journey.take_id)}
        >
          <PlayIcon style={{ marginLeft: "-5px" }} />
          {"Watch today's take"}
        </Link>
      )}
    </section>
  );
}

/** Main, MainEmpty, MainMenu, MainRename, MainDelete and MainFree. */
function MainScreen({ view, options }: { view: TodayView; options: OptionsJourney[] }) {
  const newHref = newJourneyHref(view.can_start_journey);
  return (
    <div className="s30 phone only-phone">
      <JourneyOptions journeys={options}>
        <AppBar brandHref="/today">
          <ProChip />
        </AppBar>

        <main className="screen" style={SCREEN_STYLE}>
          <h1 className="display d-l"><RevealText text={greeting(view.name)} /></h1>

          {view.journeys.length > 0 ? (
            <div className="stack" style={{ "--gap": "14px" }}>
              {view.journeys.map((journey, index) => isWaiting(journey) ? (
                <WaitingTile key={journey.id} journey={journey} labelId={`journey-${index + 1}`} withOptions />
              ) : (
                <LaterTile key={journey.id} journey={journey} labelId={`journey-${index + 1}`} isPro={view.is_pro} />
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

/**
 * DeskToday, DeskTodayEmpty, DeskTodayMenu, DeskTodayRename, DeskTodayDelete and DeskTodayFree. A journey
 * recorded today, or one that opens later, gets DeskDone's white tile.
 */
function DeskTodayScreen({ view, options }: { view: TodayView; options: OptionsJourney[] }) {
  const newHref = newJourneyHref(view.can_start_journey);
  return (
    <div className="s30 only-desk">
      <div className="dt-page">
        <JourneyOptions journeys={options} center>
          <TopNav active="today">
            <ProChip />
          </TopNav>

          <main className="a-main stack dt-main" style={{ "--gap": "24px" }}>
            <h1 className="display" style={{ fontSize: "40px" }}><RevealText text={greeting(view.name)} /></h1>

            {view.journeys.length > 0 ? (
              <div className="stack" style={{ "--gap": "24px" }}>
                <div className="dt-tiles">
                  {view.journeys.map((journey, index) => isWaiting(journey) ? (
                    <DeskWaitingTile key={journey.id} journey={journey} labelId={`dt-${index + 1}`} withOptions />
                  ) : (
                    <DeskLaterTile key={journey.id} journey={journey} labelId={`dt-${index + 1}`} isPro={view.is_pro} />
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

/**
 * Done, after "Done for today" on a phone. It arrives softly: the title word by word, then the tiles, then the
 * reminder, under a short burst of confetti (Today draws it once for both layouts).
 */
function DoneScreen({ view }: { view: TodayView }) {
  return (
    <div className="s30 phone only-phone">
      <AppBar brandHref="/today">
        <ProChip />
      </AppBar>

      <main className="screen" style={SCREEN_STYLE}>
        <h1 className="display d-l m-in"><RevealText text={doneTitle(view.name)} /></h1>

        {view.journeys.map((journey, index) => isWaiting(journey) ? (
          <WaitingTile key={journey.id} journey={journey} labelId={`journey-${index + 1}`} withOptions={false} className="m-in-2" />
        ) : (
          <LaterTile key={journey.id} journey={journey} labelId={`journey-${index + 1}`} isPro={view.is_pro} className="m-in-2" />
        ))}

        <ReminderRow className="dn-toggle dn-remind m-in-3" center={false} />
      </main>

      <TabBar active="today" />
    </div>
  );
}

/** DeskDone, after "Done for today" on a large screen. It arrives as Done does. */
function DeskDoneScreen({ view }: { view: TodayView }) {
  return (
    <div className="s30 only-desk">
      <div className="dt-page">
        <TopNav active="today">
          <ProChip />
        </TopNav>

        <main className="a-main stack dt-main" style={{ "--gap": "24px" }}>
          <h1 className="display m-in" style={{ fontSize: "40px" }}><RevealText text={doneTitle(view.name)} /></h1>

          <div className="dt-tiles m-in-2">
            {view.journeys.map((journey, index) => isWaiting(journey) ? (
              <DeskWaitingTile key={journey.id} journey={journey} labelId={`ddn-${index + 1}`} withOptions={false} />
            ) : (
              <DeskLaterTile key={journey.id} journey={journey} labelId={`ddn-${index + 1}`} isPro={view.is_pro} />
            ))}
          </div>

          <ReminderRow className="dn-toggle dn-remind ddn-remind m-in-3" center />
        </main>
      </div>
    </div>
  );
}

/** The /today screen for the loaded view; `doneJourneyId` is the journey that "Done for today" came from. */
export function Today({ view, doneJourneyId }: { view: TodayView; doneJourneyId: string | undefined }) {
  const options = view.journeys.map(({ id, name, takes }) => ({ id, name, takes }));
  return (
    <>
      <ScriptPrefetches days={scriptPrefetches(view.journeys)} />
      {todayLayout(view.journeys, doneJourneyId) === "done" ? (
        <ReminderSettings enabled={view.reminder.enabled} hour={view.reminder.hour}>
          <DoneScreen view={view} />
          <DeskDoneScreen view={view} />
          <Celebrate />
        </ReminderSettings>
      ) : (
        <>
          <MainScreen view={view} options={options} />
          <DeskTodayScreen view={view} options={options} />
        </>
      )}
    </>
  );
}
