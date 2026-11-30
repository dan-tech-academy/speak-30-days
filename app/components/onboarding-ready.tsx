import Link from "next/link";
import type { ReadyView } from "./onboarding-steps";
import { AppBar } from "./ui/app-bar";
import { Chip } from "./ui/chip";
import { LockIcon } from "./ui/icons";
import { Rundown, SETUP_STEPS } from "./ui/rundown";

/**
 * OnbReady: the journey just written, its weeks, its first three days and what the AI knows about
 * the speaker. "Rename" is drawn, but the rename dialog waits for the owner's approval, so the
 * button does nothing yet.
 */
export function OnbReadyScreen({ view }: { view: ReadyView }) {
  const { journey, weeks, profile } = view;
  const days = weeks.flatMap((week) => week.days);
  const open = days.find((day) => day.open) ?? days[0];
  const facts = profile
    ? ([["Work", profile.work], ["Audience", profile.audience], ["Goal", profile.goal]] as const).filter(([, value]) => value)
    : [];
  const sheetLabel = `${journey.days} days in ${weeks.length} weeks.${open?.open ? ` Day ${open.day_number} is open.` : ""}`;

  return (
    <div className="s30 phone phone-column">
      <AppBar><span className="label">Done 3 of 3</span></AppBar>
      <Rundown steps={SETUP_STEPS} current={SETUP_STEPS.length} label="All 3 setup steps done" />

      <main className="screen" style={{ "--gap": "26px", paddingTop: "18px" }}>
        <section className="slate is-studio stack" style={{ "--gap": "20px", padding: "24px 22px" }} aria-labelledby="ready-title">
          <div className="row between is-top" style={{ "--gap": "12px" }}>
            <h1 id="ready-title" className="display d-l">{journey.name}</h1>
            <button className="btn btn-quiet btn-sm" type="button" style={{ margin: "-4px -12px 0 0" }}>Rename</button>
          </div>
          <div className="sheet" role="img" aria-label={sheetLabel}>
            {weeks.map((week) => (
              <div key={week.week_number} className="sheet-row">
                {week.days.map((day) => <i key={day.day_number} className={day.open ? "is-today" : undefined}>{day.day_number}</i>)}
              </div>
            ))}
          </div>
        </section>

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
      </main>

      <div className="dock is-sticky">
        {open && (
          <Link className="btn btn-air btn-lg btn-block" href={`/journeys/${encodeURIComponent(journey.id)}/day/${open.day_number}/prep`}>
            {`Record Day ${open.day_number}`}
          </Link>
        )}
        {view.first_take_free && <p className="caption center">Your first take gets AI feedback, free.</p>}
      </div>
    </div>
  );
}
