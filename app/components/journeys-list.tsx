import Link from "./ui/link";
import type { JourneyListItem, JourneysView } from "@/lib/journeys";
import { AppBar } from "./ui/app-bar";
import { ProChip } from "./ui/chip";
import { Meter } from "./ui/meter";
import { TabBar } from "./ui/tab-bar";
import { ChevronRightIcon, PlusIcon } from "./ui/icons";
import { JourneyOptions } from "./journeys-options";
import { RevealText } from "./reveal-text";
import { journeyHref, newJourneyHref } from "./journeys-text";

/** The share of a journey's days recorded, in percent with two decimals as the artboard writes it ("26.67"). */
export function recordedPercent(recorded: number, days: number): number {
  return days > 0 ? Number(((recorded / days) * 100).toFixed(2)) : 0;
}

/**
 * One journey of the list: its name opening the plan, the three-dot button, "8 of 30 days" and its track.
 * Running journeys are titled at the list's level (h2), finished ones under the "Finished" heading (h3).
 * `data-journey-id` lets a delete fold the row away before the list loads again.
 */
function JourneyItem({ journey, Heading }: { journey: JourneyListItem; Heading: "h2" | "h3" }) {
  return (
    <li className="card stack jl-item" style={{ "--gap": "16px" }} data-journey-id={journey.id}>
      <div className="row between" style={{ "--gap": "12px" }}>
        <Heading className="title">
          <Link className="jl-open" href={journeyHref(journey.id)}>{journey.name}<ChevronRightIcon className="is-s faint" /></Link>
        </Heading>
        <JourneyOptions
          journey={{ id: journey.id, name: journey.name, takes: journey.takes }}
          className="btn btn-quiet btn-icon more jl-more"
          afterDelete="refresh"
        />
      </div>
      <div className="stack" style={{ "--gap": "8px" }}>
        {/* The days recorded count up as the track fills (motion.ts). */}
        <p className="small muted"><span className="m-count">{journey.recorded_days}</span>{` of ${journey.days} days`}</p>
        <Meter value={recordedPercent(journey.recorded_days, journey.days)} hidden />
      </div>
    </li>
  );
}

/**
 * Journeys: every journey of the person on the phone, or the tile that starts one. Running journeys
 * come first, then "New journey", then the finished ones under "Finished" (JourneysFinished).
 */
export function JourneysListScreen({ view }: { view: JourneysView }) {
  const newHref = newJourneyHref(view.can_start_journey);
  const running = view.journeys.filter((journey) => journey.status === "active");
  const finished = view.journeys.filter((journey) => journey.status === "finished");
  return (
    <div className="s30 phone only-phone">
      <AppBar brandHref="/today">
        <ProChip />
      </AppBar>

      <main className="screen" style={{ "--gap": "14px", paddingTop: "6px" }}>
        <h1 className="display d-l"><RevealText text="Journeys" /></h1>

        {view.journeys.length > 0 ? (
          <>
            <div className="stack" style={{ "--gap": "14px" }}>
              {/* With only finished journeys no running list is drawn, so "New journey" follows the title. */}
              {running.length > 0 && (
                <ul className="stack" style={{ "--gap": "14px" }}>
                  {running.map((journey) => <JourneyItem key={journey.id} journey={journey} Heading="h2" />)}
                </ul>
              )}

              <Link className="btn btn-line btn-block" href={newHref}><PlusIcon />New journey</Link>
            </div>

            {finished.length > 0 && (
              <section className="stack" style={{ "--gap": "10px" }} aria-labelledby="jf-finished">
                <h2 id="jf-finished" className="title jf-group">Finished</h2>
                <ul className="stack" style={{ "--gap": "14px" }}>
                  {finished.map((journey) => <JourneyItem key={journey.id} journey={journey} Heading="h3" />)}
                </ul>
              </section>
            )}
          </>
        ) : (
          <section className="slate is-studio stack m-lit" style={{ "--gap": "18px" }} aria-labelledby="journey-none">
            <h2 id="journey-none" className="display d-m"><RevealText text="Start your next journey." /></h2>
            <Link className="btn btn-air btn-lg btn-block m-sheen" href={newHref}>New journey</Link>
          </section>
        )}
      </main>

      <TabBar active="journeys" />
    </div>
  );
}
