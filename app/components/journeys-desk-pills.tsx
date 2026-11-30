"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlusIcon } from "./ui/icons";
import { JourneyOptions } from "./journeys-options";
import { journeyHref } from "./journeys-text";

/**
 * The row of pills that switches the journey on the large-screen Journeys page, with "New journey"
 * and the three-dot button of the selected journey at its end.
 */
export function DeskJourneyPills({
  journeys,
  selected,
  view,
  newHref,
  deleteNote,
  afterDelete,
}: {
  journeys: ReadonlyArray<{ id: string; name: string }>;
  selected: { id: string; name: string };
  /** The view the route shows, kept when another journey is picked. */
  view: "" | "/progress" | "/takes";
  newHref: string;
  deleteNote: string;
  afterDelete: "refresh" | "list";
}) {
  const router = useRouter();
  return (
    <div className="w-tabs dj-pills" role="group" aria-label="Journey">
      {journeys.map((journey) => {
        const on = journey.id === selected.id;
        return (
          <button
            key={journey.id}
            className={on ? "w-tab is-on" : "w-tab"}
            type="button"
            aria-pressed={on}
            onClick={on ? undefined : () => router.push(journeyHref(journey.id, view))}
          >
            {journey.name}
          </button>
        );
      })}
      <Link className="btn btn-line dj-new" href={newHref}><PlusIcon />New journey</Link>
      <span className="grow" aria-hidden="true"></span>
      <JourneyOptions
        journey={{ id: selected.id, name: selected.name }}
        deleteNote={deleteNote}
        className="btn btn-line btn-icon dj-more"
        center
        afterDelete={afterDelete}
      />
    </div>
  );
}
