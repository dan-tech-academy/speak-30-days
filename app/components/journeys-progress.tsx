import Link from "./ui/link";
import type { ProgressView } from "@/lib/journeys";
import { TabBar } from "./ui/tab-bar";
import { WaveIcon } from "./ui/icons";
import { JourneyBar, JourneyTitle } from "./journeys-head";
import { JourneyChart, progressCharts } from "./journeys-chart";
import { RevealText } from "./reveal-text";

/** "takes", "minutes on camera" after the value, singular for one. */
export function totalsCaptions(takes: number, minutes: number): [string, string] {
  return [takes === 1 ? "take" : "takes", minutes === 1 ? "minute on camera" : "minutes on camera"];
}

/** Progress: the six charts of one journey on the phone. */
export function JourneyProgressScreen({ view }: { view: ProgressView }) {
  const { journey } = view;
  const [confidence, length, ...measured] = progressCharts(view, "phone");
  const [takesCaption, minutesCaption] = totalsCaptions(view.takes, view.minutes);
  return (
    <div className="s30 phone only-phone">
      <JourneyBar journey={journey} takes={view.takes} />

      <main className="screen" style={{ "--gap": "14px", paddingTop: "6px" }}>
        <JourneyTitle journey={journey} view="progress" />

        <section className="grid-2" style={{ "--gap": "8px" }} aria-label="Totals so far">
          <div className="card stat pg-total" style={{ "--gap": "2px" }}><span className="stat-value">{view.takes}</span><span className="caption">{takesCaption}</span></div>
          <div className="card stat pg-total" style={{ "--gap": "2px" }}><span className="stat-value">{view.minutes}</span><span className="caption">{minutesCaption}</span></div>
        </section>

        <section className="stack" style={{ "--gap": "12px", paddingTop: "14px" }} aria-labelledby="pg-self">
          <h2 id="pg-self" className="display d-s" style={{ padding: "0 4px" }}><RevealText text="How you rate yourself" /></h2>
          <JourneyChart tile={confidence} />
          <JourneyChart tile={length} />
        </section>

        <section className="stack" style={{ "--gap": "12px", paddingTop: "14px" }} aria-labelledby="pg-ai">
          <h2 id="pg-ai" className="display d-s row" style={{ "--gap": "8px", padding: "0 4px" }}><WaveIcon /><RevealText text="What the AI coach measured" /></h2>
          {view.ai_first_take_only && (
            <p className="notice"><span>Free measures your first take. Pro measures every take. <Link className="link m-shine" href="/pro">See Pro</Link></span></p>
          )}
          {measured.map((tile) => <JourneyChart key={tile.kind} tile={tile} />)}
        </section>
      </main>

      <TabBar active="journeys" current="true" />
    </div>
  );
}
