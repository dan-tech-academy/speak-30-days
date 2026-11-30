import Link from "next/link";
import type { DayView } from "@/lib/journeys";
import { formatDateTime, formatDuration, rateUnitLabel, withLabel } from "@/lib/format";
import { Fold } from "./ui/fold";
import { SessionBar } from "./ui/session-bar";
import { DayTakes, type DayTakeItem } from "./journeys-day-takes";
import { countLabel, journeyHref, prepHref, takeHref } from "./journeys-text";

/** The paragraphs of a script, separated by blank lines. */
function paragraphs(script: string): string[] {
  return script.split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean);
}

/** DayDetail: the takes of a recorded day, its script and "Record another take". Drawn for the phone only. */
export function DayDetailScreen({ view }: { view: DayView }) {
  const { journey, day } = view;
  const takes: DayTakeItem[] = view.takes.map((take) => ({
    id: take.id,
    number: take.take_number,
    kind: take.kind,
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
  return (
    <div className="s30 phone phone-column">
      <SessionBar backHref={journeyHref(journey.id)} backLabel="Journey" label={`Day ${day.day_number} of ${journey.days}`} />

      <main className="screen" style={{ "--gap": "24px", paddingTop: "14px" }}>
        <h1 className="display d-l">{day.title}</h1>

        <DayTakes heading={countLabel(takes.length, "take")} takes={takes} journeyHref={journeyHref(journey.id)} />

        {day.script && (
          <Fold summary="Script for this day" chevronClassName="faint">
            <div className="fold-body script">
              {paragraphs(day.script).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            </div>
          </Fold>
        )}
      </main>

      <div className="dock is-sticky">
        <Link className="btn btn-line btn-lg btn-block" href={prepHref(journey.id, day.day_number)}>Record another take</Link>
      </div>
    </div>
  );
}
