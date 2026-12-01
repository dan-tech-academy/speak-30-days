import Link from "./ui/link";
import { RevealText } from "./reveal-text";
import { setupBar, type JourneyFlow } from "@/lib/onboarding-flow";
import { JourneyRenameButton } from "./journey-rename-button";
import { PhoneOrDesk, SetupPhoneTop, SetupTop } from "./onboarding-layout";
import type { ReadyView } from "./onboarding-steps";
import { Chip } from "./ui/chip";
import { LockIcon } from "./ui/icons";

/**
 * OnbReady and DeskOnbReady: the journey just written, its weeks, its first three days and what the AI
 * knows about the speaker. "Rename" opens the journey's rename dialog (MainRename). A later journey's
 * bar has its two steps done ("Done 2 of 2").
 */
export function OnbReadyScreen({ flow, view }: { flow: JourneyFlow; view: ReadyView }) {
  const { journey, weeks, profile } = view;
  const bar = setupBar(flow, "ready");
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

  // The days ripple in week by week, each week from its first day to its last (--w, --c).
  const sheet = (
    <div className="sheet" role="img" aria-label={sheetLabel}>
      {weeks.map((week, row) => (
        <div key={week.week_number} className="sheet-row" style={{ "--w": row }}>
          {week.days.map((day, column) => (
            <i key={day.day_number} className={day.open ? "is-today" : undefined} style={{ "--c": column }}>{day.day_number}</i>
          ))}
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
      <SetupPhoneTop bar={bar} />

      <main className="screen" style={{ "--gap": "26px", paddingTop: "18px" }}>
        <section className="slate is-studio stack m-lit" style={{ "--gap": "20px", padding: "24px 22px" }} aria-labelledby="ready-title">
          <div className="row between is-top" style={{ "--gap": "12px" }}>
            <h1 id="ready-title" className="display d-l"><RevealText text={journey.name} /></h1>
            <JourneyRenameButton journey={renamed} className="btn btn-quiet btn-sm" style={{ margin: "-4px -12px 0 0" }} />
          </div>
          {sheet}
        </section>
        {details}
      </main>

      <div className="dock is-sticky m-dock">
        {prepHref && <Link className="btn btn-air btn-lg btn-block m-sheen" href={prepHref}>{recordLabel}</Link>}
        {view.first_take_free && <p className="caption center">{freeLine}</p>}
      </div>
    </div>
  );

  // The large screen: the sheet and "Record Day 1" inside the black tile; weeks, days and profile beside it.
  const desk = (
    <div className="s30 only-desk">
      <div className="ob-page">
        <SetupTop bar={bar} />

        <main className="a-main ob-main">
          <div className="a-cols">
            <section className="slate is-studio a-tile m-lit" aria-labelledby="ready-title">
              <JourneyRenameButton journey={renamed} className="btn btn-quiet btn-sm rd-rename" center />
              <div className="stack" style={{ "--gap": "28px" }}>
                <h1 id="ready-title" className="display a-tile-title" style={{ paddingRight: "96px" }}><RevealText text={journey.name} /></h1>
                {sheet}
              </div>
              <div className="rd-go">
                {prepHref && <Link className="btn btn-air btn-lg a-tile-go m-sheen" href={prepHref}>{recordLabel}</Link>}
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
