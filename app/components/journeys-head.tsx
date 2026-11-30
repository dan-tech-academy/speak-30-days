import { SessionBar } from "./ui/session-bar";
import { Seg } from "./ui/seg";
import { JourneyOptions } from "./journeys-options";
import { deleteJourneyNote, journeyHref } from "./journeys-text";

export type JourneyViewName = "plan" | "progress" | "takes";

type JourneyRef = { id: string; name: string };

/** The bar of a journey's Plan, Progress and Takes: back to Journeys, and the three-dot button. */
export function JourneyBar({ journey, takes }: { journey: JourneyRef; takes: number }) {
  return (
    <SessionBar backHref="/journeys" backLabel="Journeys">
      <JourneyOptions
        journey={{ id: journey.id, name: journey.name }}
        deleteNote={deleteJourneyNote(takes)}
        className="btn btn-quiet btn-icon more"
        afterDelete="list"
      />
    </SessionBar>
  );
}

/** The journey's name and the switch between its three views. */
export function JourneyTitle({ journey, view }: { journey: JourneyRef; view: JourneyViewName }) {
  return (
    <div className="stack" style={{ "--gap": "14px" }}>
      <h1 className="display d-l">{journey.name}</h1>
      <Seg
        label="View"
        value={view}
        options={[
          { value: "plan", label: "Plan", href: journeyHref(journey.id) },
          { value: "progress", label: "Progress", href: journeyHref(journey.id, "/progress") },
          { value: "takes", label: "Takes", href: journeyHref(journey.id, "/takes") },
        ]}
      />
    </div>
  );
}
