"use client";

import Link from "./ui/link";
import { useRouter } from "next/navigation";
import { CheckIcon, PlusIcon } from "./ui/icons";
import { JourneyOptions } from "./journeys-options";
import { journeyHref } from "./journeys-text";

/**
 * The row of pills that switches the journey on the large-screen Journeys page, with "New journey"
 * and the three-dot button of the selected journey at its end. A check marks the pill of a finished
 * journey (DeskJourneyFinished). `data-journey-id` lets a delete fold the pill away before the page
 * loads again.
 */
export function DeskJourneyPills({
  journeys,
  selected,
  view,
  newHref,
  afterDelete,
}: {
  journeys: ReadonlyArray<{ id: string; name: string; finished: boolean }>;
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
        const open = on ? undefined : () => router.push(journeyHref(journey.id, view));
        if (journey.finished) {
          return (
            <button
              key={journey.id}
              className={on ? "w-tab is-on djf-pill" : "w-tab djf-pill"}
              type="button"
              aria-pressed={on}
              aria-label={`${journey.name}, finished`}
              data-journey-id={journey.id}
              onClick={open}
            >
              <CheckIcon className="is-s" />
              {journey.name}
            </button>
          );
        }
        return (
          <button
            key={journey.id}
            className={on ? "w-tab is-on" : "w-tab"}
            type="button"
            aria-pressed={on}
            data-journey-id={journey.id}
            onClick={open}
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
