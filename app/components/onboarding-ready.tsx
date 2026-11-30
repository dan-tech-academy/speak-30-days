import Link from "next/link";
import { JourneyRenameButton } from "./journey-rename-button";
import { PhoneOrDesk, SetupTop } from "./onboarding-layout";
import type { ReadyView } from "./onboarding-steps";
import { AppBar } from "./ui/app-bar";
import { Chip } from "./ui/chip";
import { LockIcon } from "./ui/icons";
import { Rundown, SETUP_STEPS } from "./ui/rundown";

/**
 * OnbReady and DeskOnbReady: the journey just written, its weeks, its first three days and what the AI
 * knows about the speaker. "Rename" opens the journey's rename dialog (MainRename).
 */
export function OnbReadyScreen({ view }: { view: ReadyView }) {
  const { journey, weeks, profile } = view;
  // A journey just written has no take, which only the delete confirmation would read
  const renamed = { id: journey.id, name: journey.name, takes: 0 };
  const days = weeks.flatMap((week) => week.days);
  const open = days.find((day) => day.open) ?? days[0];
  const facts = profile
    ? ([["Work", profile.work], ["Audience", profile.audience], ["Goal", profile.goal]] as const).filter(([, value]) => value)
    : [];
  const sheetLabel = `${journey.days} days in ${weeks.length} weeks.${open?.open ? ` Day ${open.day_number} is open.` : ""}`;
  const prepHref = open ? `/journeys/${encodeURIComponent(journey.id)}/day/${open.day_number}/prep` : null;
  const recordLabel = open ? `Record Day ${open.day_number}` : "";
  const freeLine = "Your first take gets AI feedback, free.";

  const sheet = (
    <div className="sheet" role="img" aria-label={sheetLabel}>
      {weeks.map((week) => (
        <div key={week.week_number} className="sheet-row">
          {week.days.map((day) => <i key={day.day_number} className={day.open ? "is-today" : undefined}>{day.day_number}</i>)}
        </div>
      ))}
    </div>
  );

  const details = (
    <>
      <section className="stack" style={{ "--gap": "10px" }} aria-labelledby="ready-weeks">
        <h2 id="ready-weeks" className="title" style={{ paddingLeft: "4px" }}>{weeks.length} weeks</h2>
        <ol className="list">
          {weeks.map((week) => (
            <li key={week.week_number}>
              <span className="index">{week.week_number}</span>
              <span className="strong grow">{`Week ${week.week_number}: ${week.title}`}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="stack" style={{ "--gap": "10px" }} aria-labelledby="ready-first">
        <h2 id="ready-first" className="title" style={{ paddingLeft: "4px" }}>First 3 days</h2>
        <ol className="list ready-days">
          {days.slice(0, 3).map((day) => (day.open ? (
            <li key={day.day_number}>
              <span className="cell is-today" aria-hidden="true">{day.day_number}<span className="tally"></span></span>
              <span className="strong grow">{day.title}</span>
              <Chip tone="accent">Today</Chip>
            </li>
          ) : (
            <li key={day.day_number}>
              <span className="cell is-locked" aria-hidden="true">{day.day_number}</span>
              <span className="grow muted">{day.title}</span>
              <LockIcon className="is-s faint" label="Locked" />
            </li>
          )))}
        </ol>
      </section>

      <section className="card stack" style={{ "--gap": "14px" }} aria-labelledby="ready-profile">
        <h2 id="ready-profile" className="title">What the AI knows about you</h2>
        <dl className="stack ready-facts" style={{ "--gap": "10px" }}>
          {facts.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}
        </dl>
        <Link className="link small" href="/me" style={{ display: "inline-flex", alignItems: "center", alignSelf: "flex-start", minHeight: "44px", margin: "-8px 0 -12px" }}>Edit profile</Link>
      </section>
    </>
  );

  const phone = (
    <div className="s30 phone only-phone">
      <AppBar><span className="label">Done 3 of 3</span></AppBar>
      <Rundown steps={SETUP_STEPS} current={SETUP_STEPS.length} label="All 3 setup steps done" />

      <main className="screen" style={{ "--gap": "26px", paddingTop: "18px" }}>
        <section className="slate is-studio stack" style={{ "--gap": "20px", padding: "24px 22px" }} aria-labelledby="ready-title">
          <div className="row between is-top" style={{ "--gap": "12px" }}>
            <h1 id="ready-title" className="display d-l">{journey.name}</h1>
            <JourneyRenameButton journey={renamed} className="btn btn-quiet btn-sm" style={{ margin: "-4px -12px 0 0" }} />
          </div>
          {sheet}
        </section>
        {details}
      </main>

      <div className="dock is-sticky">
        {prepHref && <Link className="btn btn-air btn-lg btn-block" href={prepHref}>{recordLabel}</Link>}
        {view.first_take_free && <p className="caption center">{freeLine}</p>}
      </div>
    </div>
  );

  // The large screen: the sheet and "Record Day 1" inside the black tile; weeks, days and profile beside it.
  const desk = (
    <div className="s30 only-desk">
      <div className="ob-page">
        <SetupTop current={SETUP_STEPS.length} label="All 3 setup steps done" step="Done 3 of 3" />

        <main className="a-main ob-main">
          <div className="a-cols">
            <section className="slate is-studio a-tile" aria-labelledby="ready-title">
              <JourneyRenameButton journey={renamed} className="btn btn-quiet btn-sm rd-rename" center />
              <div className="stack" style={{ "--gap": "28px" }}>
                <h1 id="ready-title" className="display a-tile-title" style={{ paddingRight: "96px" }}>{journey.name}</h1>
                {sheet}
              </div>
              <div className="rd-go">
                {prepHref && <Link className="btn btn-air btn-lg a-tile-go" href={prepHref}>{recordLabel}</Link>}
                {view.first_take_free && <p className="caption">{freeLine}</p>}
              </div>
            </section>

            <div className="stack" style={{ "--gap": "26px" }}>
              {details}
            </div>
          </div>
        </main>
      </div>
    </div>
  );

  return <PhoneOrDesk phone={phone} desk={desk} />;
}
