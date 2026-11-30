import type { ShareCardView } from "@/lib/journeys";
import { ArrowRightIcon } from "./ui/icons";
import { perMinute, rating } from "./journeys-share";

/** How the arrow between two figures reads aloud: "down to" or "up to", plain "to" when they are equal. */
function direction(first: number | null, last: number | null): string {
  if (first === null || last === null || first === last) return "to";
  return last < first ? "down to" : "up to";
}

/**
 * ShareCard: the 1080 by 1350 card of a finished journey. It is the page `/journeys/<id>/share-card`,
 * the preview in the share card sheet of Complete, and what "Save image" draws (journeys-share-image.ts).
 */
export function ShareCardScreen({ view }: { view: ShareCardView }) {
  const { journey } = view;
  const days = journey.days;
  const recorded = view.recorded_days === days ? `all ${days}` : `${view.recorded_days} of ${days}`;
  return (
    <div className="s30 is-studio" style={{ width: "1080px", height: "1350px", padding: "72px 72px 64px", display: "flex", flexDirection: "column" }}>
      <header className="row">
        <span className="brand" style={{ gap: "16px", fontSize: "40px" }}><span className="tally" style={{ width: "18px", height: "18px" }}></span>30speaks.app</span>
      </header>

      <p className="num sc-num" style={{ marginTop: "84px" }}>{view.recorded_days}<span>{`/${days}`}</span></p>
      {view.name && <p className="display sc-name" style={{ marginTop: "56px" }}>{view.name}</p>}

      <div className="sc-sheet" style={{ marginTop: "auto" }} role="img" aria-label={`${days} day tiles, ${recorded} days recorded`}>
        {Array.from({ length: days }, (_, index) => (
          <span key={index} className={index === days - 1 ? "cell is-last" : "cell"} aria-hidden="true">{index + 1}</span>
        ))}
      </div>

      <dl className="sc-facts" style={{ marginTop: "12px" }}>
        <div>
          <dt>on camera</dt>
          <dd>{view.minutes}<small>min</small></dd>
        </div>
        <div>
          <dt>filler words a minute</dt>
          <dd>
            {perMinute(view.fillers_per_minute.first)}
            <ArrowRightIcon label={direction(view.fillers_per_minute.first, view.fillers_per_minute.last)} />
            {perMinute(view.fillers_per_minute.last)}
          </dd>
        </div>
        <div>
          <dt>confidence</dt>
          <dd>
            {rating(view.confidence.first)}
            <ArrowRightIcon label={direction(view.confidence.first, view.confidence.last)} />
            {rating(view.confidence.last)}
          </dd>
        </div>
      </dl>

      <footer className="row between" style={{ marginTop: "48px", alignItems: "flex-end" }}>
        <span className="display" style={{ fontSize: "48px", lineHeight: "1", letterSpacing: "-.03em" }}>{`${journey.take_seconds} seconds a day.`}</span>
      </footer>
    </div>
  );
}
