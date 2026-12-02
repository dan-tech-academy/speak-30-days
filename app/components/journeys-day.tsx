import Link from "./ui/link";
import type { DayView } from "@/lib/journeys";
import { formatDateTime, formatDuration, rateUnitLabel, withLabel } from "@/lib/format";
import { ChevronLeftIcon } from "./ui/icons";
import { RevealText } from "./reveal-text";
import { Fold } from "./ui/fold";
import { SessionBar } from "./ui/session-bar";
import { DayTakes, type DayTakeItem } from "./journeys-day-takes";
import { CleanupDialog, DayCleanupProvider } from "./journeys-day-cleanup";
import { countLabel, journeyHref, prepHref, takeHref } from "./journeys-text";

/** The paragraphs of a script, separated by blank lines. */
function paragraphs(script: string): string[] {
  return script.split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean);
}

/**
 * DayDetail (phone) and DeskDayDetail (from 900px): the takes of a recorded day, its script and
 * "Record another take", with the clean-up of a take on Pro (DayDetailCleanup and its states).
 * Both markups are rendered and the window's width shows one; they share the clean-up state.
 */
export function DayDetailScreen({ view }: { view: DayView }) {
  const { journey, day } = view;
  const takes: DayTakeItem[] = view.takes.map((take) => ({
    id: take.id,
    number: take.take_number,
    kind: take.kind,
    preview: take.has_preview,
    length: formatDuration(take.duration_ms),
    recordedAt: formatDateTime(take.recorded_at, view.timezone),
    chips: take.chips
      ? [
        `${take.chips.rate} ${rateUnitLabel(take.chips.rate_unit, journey.language)}`,
        countLabel(take.chips.fillers, "filler"),
        `${take.chips.on_script}% on script`,
      ]
      : null,
    coach: take.coach_note ? withLabel("Coach", take.coach_note) : null,
    feedbackHref: takeHref(journey.id, day.day_number, take.id),
  }));
  const heading = countLabel(takes.length, "take");
  const back = journeyHref(journey.id);
  const record = prepHref(journey.id, day.day_number);
  const dayLabel = `Day ${day.day_number} of ${journey.days}`;
  const script = day.script ? paragraphs(day.script) : null;
  const scriptBody = script && (
    <div className="fold-body script">
      {script.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
    </div>
  );

  return (
    <DayCleanupProvider>
      <div className="s30 phone only-phone">
        <SessionBar backHref={back} backLabel="Journey" label={dayLabel} />

        <main className="screen" style={{ "--gap": "24px", paddingTop: "14px" }}>
          <h1 className="display d-l"><RevealText text={day.title} /></h1>

          <DayTakes layout="phone" heading={heading} headingId="takes-title" takes={takes} journeyHref={back} />

          {scriptBody && <Fold summary="Script for this day" chevronClassName="faint">{scriptBody}</Fold>}
        </main>

        <div className="dock is-sticky">
          <Link className="btn btn-line btn-lg btn-block" href={record}>Record another take</Link>
        </div>
        <CleanupDialog titleId="cu-title" />
      </div>

      <div className="s30 only-desk">
        <div className="ddd-page">
          <header className="ddd-top">
            <Link className="btn btn-quiet btn-sm" href={back}><ChevronLeftIcon className="is-s" />Journey</Link>
            <span className="label">{dayLabel}</span>
          </header>

          <main className="a-main stack" style={{ "--gap": "24px" }}>
            <div className="ddd-head">
              <h1 className="display ddd-title"><RevealText text={day.title} /></h1>
              <Link className="btn btn-line btn-lg" href={record}>Record another take</Link>
            </div>

            <div className="a-cols ddd-cols">
              <DayTakes layout="desk" heading={heading} headingId="ddd-takes-title" takes={takes} journeyHref={back} />

              {scriptBody && (
                <Fold summary="Script for this day" chevronClassName="faint" className="ddd-script" open>{scriptBody}</Fold>
              )}
            </div>
          </main>
          <CleanupDialog center titleId="ddd-cu-title" />
        </div>
      </div>
    </DayCleanupProvider>
  );
}
