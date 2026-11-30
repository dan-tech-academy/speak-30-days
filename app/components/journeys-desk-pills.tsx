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
  afterDelete,
}: {
  journeys: ReadonlyArray<{ id: string; name: string }>;
  /** The selected journey, with its takes for the delete confirmation. */
  selected: { id: string; name: string; takes: number };
  /** The view the route shows, kept when another journey is picked. */
  view: "" | "/progress" | "/takes";
  newHref: string;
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
        journey={selected}
        className="btn btn-line btn-icon dj-more"
        center
        afterDelete={afterDelete}
      />
    </div>
  );
}
