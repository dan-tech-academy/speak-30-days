import Link from "next/link";
import type { JourneysView } from "@/lib/journeys";
import { AppBar } from "./ui/app-bar";
import { ProChip } from "./ui/chip";
import { Meter } from "./ui/meter";
import { TabBar } from "./ui/tab-bar";
import { ChevronRightIcon, PlusIcon } from "./ui/icons";
import { JourneyOptions } from "./journeys-options";
import { deleteJourneyNote, journeyHref, newJourneyHref } from "./journeys-text";

/** The share of a journey's days recorded, in percent with two decimals as the artboard writes it ("26.67"). */
export function recordedPercent(recorded: number, days: number): number {
  return days > 0 ? Number(((recorded / days) * 100).toFixed(2)) : 0;
}

/** Journeys: every journey of the person on the phone, or the tile that starts one. */
export function JourneysListScreen({ view }: { view: JourneysView }) {
  const newHref = newJourneyHref(view.can_start_journey);
  return (
    <div className="s30 phone only-phone">
      <AppBar brandHref="/today">
        <ProChip />
      </AppBar>

      <main className="screen" style={{ "--gap": "14px", paddingTop: "6px" }}>
        <h1 className="display d-l">Journeys</h1>

        {view.journeys.length > 0 ? (
          <div className="stack" style={{ "--gap": "14px" }}>
            <ul className="stack" style={{ "--gap": "14px" }}>
              {view.journeys.map((journey) => (
                <li key={journey.id} className="card stack jl-item" style={{ "--gap": "16px" }}>
                  <div className="row between" style={{ "--gap": "12px" }}>
                    <h2 className="title">
                      <Link className="jl-open" href={journeyHref(journey.id)}>{journey.name}<ChevronRightIcon className="is-s faint" /></Link>
                    </h2>
                    <JourneyOptions
                      journey={{ id: journey.id, name: journey.name }}
                      deleteNote={deleteJourneyNote(journey.takes)}
                      className="btn btn-quiet btn-icon more jl-more"
                      afterDelete="refresh"
                    />
                  </div>
                  <div className="stack" style={{ "--gap": "8px" }}>
                    <p className="small muted">{`${journey.recorded_days} of ${journey.days} days`}</p>
                    <Meter value={recordedPercent(journey.recorded_days, journey.days)} hidden />
                  </div>
                </li>
              ))}
            </ul>

            <Link className="btn btn-line btn-block" href={newHref}><PlusIcon />New journey</Link>
          </div>
        ) : (
          <section className="slate is-studio stack" style={{ "--gap": "18px" }} aria-labelledby="journey-none">
            <h2 id="journey-none" className="display d-m">Start your next journey.</h2>
            <Link className="btn btn-air btn-lg btn-block" href={newHref}>New journey</Link>
          </section>
        )}
      </main>

      <TabBar active="journeys" />
    </div>
  );
}
