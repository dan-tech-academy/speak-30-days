import type { ShareCardView } from "@/lib/journeys";
import { ArrowRightIcon } from "./ui/icons";
import { RevealText } from "./reveal-text";
import { perMinute, rating, shareCardSize } from "./journeys-share";

/** How the arrow between two figures reads aloud: "down to" or "up to", plain "to" when they are equal. */
function direction(first: number | null, last: number | null): string {
  if (first === null || last === null || first === last) return "to";
  return last < first ? "down to" : "up to";
}

/**
 * ShareCard: the 1080 by 1350 card of a finished journey, and ShareCardLong for 60 and 90 days. It is the
 * page `/journeys/<id>/share-card`, the preview in the share card sheet of Complete, and what "Save image"
 * draws (journeys-share-image.ts).
 */
export function ShareCardScreen({ view }: { view: ShareCardView }) {
  const { journey } = view;
  const days = journey.days;
  const recorded = view.recorded_days === days ? `all ${days}` : `${view.recorded_days} of ${days}`;
  // A long journey's title and tiles carry its size class; the 30-day card's markup has none.
  const size = shareCardSize(days);
  const sized = (classes: string) => (size ? `${classes} ${size}` : classes);
  return (
    <div className="s30 is-studio" style={{ width: "1080px", height: "1350px", padding: "72px 72px 64px", display: "flex", flexDirection: "column" }}>
      <header className="row">
        <span className="brand" style={{ gap: "16px", fontSize: "40px" }}><span className="tally" style={{ width: "18px", height: "18px" }}></span>30speaks.app</span>
      </header>

      <p className={sized("num sc-num")} style={{ marginTop: "84px" }}>{view.recorded_days}<span className={size ? "sc-of" : undefined}>{`/${days}`}</span></p>
      {view.name && <p className="display sc-name" style={{ marginTop: "56px" }}><RevealText text={view.name} /></p>}

      {/* The tiles pop in one after another (`--i` of `--n`), however long the journey. */}
      <div className={sized("sc-sheet")} style={{ marginTop: "auto", "--n": days }} role="img" aria-label={`${days} day tiles, ${recorded} days recorded`}>
        {Array.from({ length: days }, (_, index) => (
          <span key={index} className={index === days - 1 ? "cell is-last" : "cell"} style={{ "--i": index }} aria-hidden="true">{index + 1}</span>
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
