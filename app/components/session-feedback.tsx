"use client";

import Link from "./ui/link";
import { useState, type CSSProperties, type ReactNode } from "react";
import type { ReadyFeedback } from "@/lib/feedback-view";
import type { TakeView } from "@/lib/journeys";
import type { TranscriptPiece } from "@/lib/speech-metrics";
import { formatDuration, rateUnitLabel, withLabel } from "@/lib/format";
import {
  fillerCaption, longPauseCaption, paceGauge, paceGaugeLabel, paceWords, spokenRateUnit, timelineLabel,
} from "@/lib/session-format";
import { ChevronLeftIcon, PlayIcon } from "./ui/icons";
import { Fold } from "./ui/fold";
import { Meter } from "./ui/meter";
import { Rundown, SESSION_STEPS } from "./ui/rundown";
import { SessionBar } from "./ui/session-bar";
import { CamFigure, SessionAlert } from "./session-parts";
import { RevealText } from "./reveal-text";
import { SelfRatingQuestions, useSelfRating } from "./session-self-rating";
import { useTakePlayer } from "./session-player";
import { usePrefetchNextScript } from "./session-prefetch";
import { PlayButton, TakeMedia, Ticks, Timeline, type Player } from "./session-feedback-player";
import { DeskFeedbackPending, PhoneFeedbackPending } from "./session-feedback-pending";
import { useFeedbackProgress } from "./session-feedback-progress";

/** No-break space: the phone artboard keeps a number and its unit together ("2.1 s"). */
const NBSP = " ";
/** As many filler ticks and pause blocks as a stat tile holds on a phone. */
const MAX_TICKS = 12;
const MAX_BLOCKS = 8;

/**
 * The Feedback step of one take, phone and large-screen markups together (the window's width shows
 * one). Until the analysis is ready it shows the writing state (FeedbackProcessing) or the failure
 * with "Try again" (FeedbackFailed); once ready, Feedback and DeskFeedback.
 */
export function SessionFeedback({ view }: { view: TakeView }) {
  // Whether the take plays while its analysis is written: the redraw waits for it.
  const [watching, setWatching] = useState(false);
  const progress = useFeedbackProgress(view.take.id, view.feedback.status, watching);
  // "Rate it in 20 seconds" closes the feedback once it is ready (FeedbackRating, DeskFeedbackRating).
  const rating = useSelfRating(view);

  usePrefetchNextScript(view.journey.id, view.day.day_number < view.journey.days ? view.day.day_number + 1 : null);

  const label = `Day ${view.day.day_number}, take ${view.take.take_number}`;
  const links = {
    done: `/today?done=${view.journey.id}`,
    prep: `/journeys/${view.journey.id}/day/${view.day.day_number}/prep`,
  };
  if (view.feedback.status !== "ready") {
    return (
      <>
        <PhoneFeedbackPending view={view} label={label} links={links} progress={progress} onWatching={setWatching} />
        <DeskFeedbackPending view={view} label={label} links={links} progress={progress} onWatching={setWatching} />
      </>
    );
  }
  const ready = view.feedback;
  // Measurements without the coach's text, or a rating that did not save: no board draws either, so
  // the reason is announced only.
  const alert = (
    <>
      <SessionAlert code={ready.coach ? null : ready.error} />
    </>
  );
  return (
    <>
      <PhoneFeedback view={view} ready={ready} rating={rating} label={label} links={links} alert={alert} />
      <DeskFeedback view={view} ready={ready} rating={rating} label={label} links={links} alert={alert} />
    </>
  );
}

type LayoutProps = {
  view: TakeView;
  ready: ReadyFeedback;
  rating: ReturnType<typeof useSelfRating>;
  /** "Day 9, take 1". */
  label: string;
  links: { done: string; prep: string };
  alert: ReactNode;
};

function PhoneFeedback({ view, ready, rating, label, links, alert }: LayoutProps) {
  const coach = ready.coach;
  return (
    <div className="s30 phone only-phone">
      <SessionBar backHref="/today" backLabel="Today" label={label} />
      <Rundown steps={SESSION_STEPS} current={3} label="Session steps" />

      <main className="screen" style={{ "--gap": "32px", paddingTop: "26px" }}>
        <h1 className="sr-only">{`AI coach feedback for ${label}`}</h1>

        {coach && <p className="lead strong"><RevealText text={coach.summary} /></p>}

        {coach && (
          <section className="slate is-studio m-lit" style={{ marginTop: "-8px", padding: "26px 22px" }} aria-labelledby="one-thing">
            <h2 id="one-thing" className="display d-m"><RevealText text={withLabel("Tomorrow", coach.tip)} /></h2>
          </section>
        )}

        <PhoneListenBack view={view} ready={ready} />

        <section className="stack" style={{ "--gap": "14px" }} aria-labelledby="numbers-title">
          <h2 id="numbers-title" className="display d-s">Your Stats</h2>
          <Stats view={view} ready={ready} tileStyle={{ padding: "16px" }} noteClass="caption" unitSpace={NBSP} />
        </section>

        {coach && coach.improvements.length > 0 && (
          <section className="stack" style={{ "--gap": "14px" }} aria-labelledby="fixes-title">
            <h2 id="fixes-title" className="display d-s">Improvements</h2>
            <Improvements improvements={coach.improvements} />
          </section>
        )}

        {ready.transcript.length > 0 && (
          <Fold summary="Transcript" chevronClassName="fb-chev">
            <div className="fold-body">
              <p className="small muted" style={{ lineHeight: "1.75" }}>{transcriptNodes(ready.transcript, NBSP)}</p>
            </div>
          </Fold>
        )}

        <section className="stack" style={{ "--gap": "14px" }} aria-labelledby="rate-title">
          <h2 id="rate-title" className="display d-s">Rate it in 20 seconds</h2>
          <div className="stack" style={{ "--gap": "22px" }}>
            <SelfRatingQuestions answers={rating.answers} answer={rating.answer} error={rating.error} ids="q" />
          </div>
        </section>
      </main>

      <div className="dock is-sticky">
        <Link className="btn btn-air btn-lg btn-block m-sheen" href={links.done}>Done for today</Link>
        <Link className="btn btn-line btn-block" href={links.prep}>Record another take</Link>
      </div>
      {alert}
    </div>
  );
}

function DeskFeedback({ view, ready, rating, label, links, alert }: LayoutProps) {
  const coach = ready.coach;
  return (
    <div className="s30 only-desk">
      <header className="df-top">
        <Link className="btn btn-quiet btn-sm" href="/today"><ChevronLeftIcon className="is-s" />Today</Link>
        <Rundown steps={SESSION_STEPS} current={3} label="Session steps" />
        <span className="label">{label}</span>
      </header>

      <main className="a-main stack" style={{ "--gap": "36px" }}>
        <h1 className="sr-only">{`AI coach feedback for ${label}`}</h1>

        <div className="df-hero">
          <section className="df-lead">
            {coach && <p className="df-summary"><RevealText text={coach.summary} /></p>}
            <div className="row wrap" style={{ "--gap": "10px", marginTop: "auto" }}>
              <Link className="btn btn-air btn-lg m-sheen" href={links.done}>Done for today</Link>
              <Link className="btn btn-line btn-lg" href={links.prep}>Record another take</Link>
            </div>
          </section>
          {coach && (
            <section className="slate is-studio df-one m-lit" aria-labelledby="df-one">
              <h2 id="df-one" className="display df-one-title"><RevealText text={withLabel("Tomorrow", coach.tip)} /></h2>
            </section>
          )}
        </div>

        <div className="df-cols">
          <DeskListenBack view={view} ready={ready} />
          <div className="stack" style={{ "--gap": "32px" }}>
            <section className="stack" style={{ "--gap": "14px" }} aria-labelledby="df-numbers">
              <h2 id="df-numbers" className="display d-s">Your Stats</h2>
              <Stats view={view} ready={ready} gridGap="12px" noteClass="stat-note" unitSpace=" " />
            </section>
            {coach && coach.improvements.length > 0 && (
              <section className="stack" style={{ "--gap": "14px" }} aria-labelledby="df-fixes">
                <h2 id="df-fixes" className="display d-s">Improvements</h2>
                <Improvements improvements={coach.improvements} />
              </section>
            )}
            <section className="stack" style={{ "--gap": "14px" }} aria-labelledby="df-rate">
              <h2 id="df-rate" className="display d-s">Rate it in 20 seconds</h2>
              <div className="stack" style={{ "--gap": "22px" }}>
                <SelfRatingQuestions answers={rating.answers} answer={rating.answer} error={rating.error} ids="dfq" />
              </div>
            </section>
          </div>
        </div>
      </main>
      {alert}
    </div>
  );
}

/** The marked timeline of an analysed take. */
function MarkedTimeline({ ready, positionMs, pauseMinWidth }: { ready: ReadyFeedback; positionMs: number; pauseMinWidth?: string }) {
  return (
    <Timeline
      durationMs={ready.duration_ms}
      marks={ready.marks}
      label={timelineLabel(ready.duration_ms, ready.marks)}
      positionMs={positionMs}
      pauseMinWidth={pauseMinWidth}
    />
  );
}

function Legend({ ready, gap, paddingTop }: { ready: ReadyFeedback; gap: string; paddingTop: string }) {
  return (
    <div className="row wrap" style={{ "--gap": gap, paddingTop }}>
      <span className="key">Filler words<span className="strong m-count">{ready.stats.fillers}</span></span>
      <span className="key is-pause">Long pauses<span className="strong m-count">{ready.stats.long_pauses}</span></span>
    </div>
  );
}

/** One row per filler and long pause; a row plays the take from that moment. */
function Moments({ ready, player, className, style }: { ready: ReadyFeedback; player: Player; className: string; style?: CSSProperties }) {
  if (!ready.marks.length) return null;
  return (
    <ol className={className} style={style}>
      {ready.marks.map((mark, index) => (
        <li key={index}>
          <button className={mark.kind === "pause" ? "moment is-pause" : "moment"} type="button" onClick={() => player.seek(mark.start_ms, true)}>
            <span className="timecode">{formatDuration(mark.start_ms)}</span>
            <span className="grow">{mark.label}</span>
            <PlayIcon className="is-s" />
          </button>
        </li>
      ))}
    </ol>
  );
}

function PhoneListenBack({ view, ready }: { view: TakeView; ready: ReadyFeedback }) {
  const player = useTakePlayer();
  return (
    <section className="stack" style={{ "--gap": "14px" }} aria-labelledby="replay-title">
      <h2 id="replay-title" className="display d-s">Listen back</h2>
      <div className="card stack" style={{ "--gap": "14px", padding: "10px 10px 18px" }}>
        <div className="cam" style={{ aspectRatio: "16 / 9", borderRadius: "16px" }}>
          <CamFigure viewBox="0 17 100 56.25" preserveAspectRatio="xMidYMid slice" />
          <TakeMedia view={view} player={player} />
          <PlayButton player={player} />
        </div>
        <div className="stack" style={{ "--gap": "4px", padding: "0 10px" }}>
          <MarkedTimeline ready={ready} positionMs={player.positionMs} pauseMinWidth="8px" />
          <Ticks durationMs={ready.duration_ms} />
          <Legend ready={ready} gap="6px 18px" paddingTop="12px" />
        </div>
      </div>
      <Moments ready={ready} player={player} className="stack fb-moments" style={{ "--gap": "2px" }} />
    </section>
  );
}

function DeskListenBack({ view, ready }: { view: TakeView; ready: ReadyFeedback }) {
  const player = useTakePlayer();
  return (
    <section className="stack" style={{ "--gap": "14px" }} aria-labelledby="df-replay">
      <h2 id="df-replay" className="display d-s">Listen back</h2>
      <div className="card df-player">
        <div className="cam" style={{ aspectRatio: "16 / 9", borderRadius: "22px" }}>
          <CamFigure viewBox="0 17 100 56.25" preserveAspectRatio="xMidYMid slice" />
          <TakeMedia view={view} player={player} />
          <PlayButton player={player} />
          <span className="over chip chip-over timecode" style={{ right: "20px", bottom: "20px", minHeight: "30px", fontSize: "13px" }}>
            {formatDuration(view.take.duration_ms ?? ready.duration_ms)}
          </span>
        </div>
        <div className="stack" style={{ "--gap": "6px", padding: "0 10px" }}>
          <MarkedTimeline ready={ready} positionMs={player.positionMs} />
          <Ticks durationMs={ready.duration_ms} />
          <Legend ready={ready} gap="6px 20px" paddingTop="8px" />
        </div>
      </div>
      <Moments ready={ready} player={player} className="df-moments" />
      {ready.transcript.length > 0 && (
        <Fold summary="Transcript" chevronClassName="fb-chev" style={{ marginTop: "6px" }}>
          <div className="fold-body">
            <p className="small muted" style={{ lineHeight: "1.8" }}>{transcriptNodes(ready.transcript, " ")}</p>
          </div>
        </Fold>
      )}
    </section>
  );
}

/** The four figures under "Your Stats", value first. */
function Stats({ view, ready, tileStyle, gridGap = "10px", noteClass, unitSpace }: {
  view: TakeView;
  ready: ReadyFeedback;
  tileStyle?: CSSProperties;
  gridGap?: string;
  noteClass: string;
  unitSpace: string;
}) {
  const stats = ready.stats;
  const gauge = paceGauge(stats.rate, stats.target_rate);
  const spokenUnit = spokenRateUnit(stats.rate_unit, view.journey.language);
  return (
    <div className="grid-2" style={{ "--gap": gridGap }}>
      <div className="card stat" style={tileStyle}>
        <span className="stat-value">{`${stats.rate} `}<small>{rateUnitLabel(stats.rate_unit, view.journey.language)}</small></span>
        <div className="gauge" role="img" aria-label={paceGaugeLabel(stats.rate, stats.target_rate, stats.pace, spokenUnit)}>
          <span className="gauge-track"></span>
          <span className="gauge-zone" style={{ left: gauge.zoneLeft, width: gauge.zoneWidth }}></span>
          <span className="gauge-dot" style={{ left: gauge.dot }}></span>
        </div>
        <span className={noteClass}>{`Pace, ${paceWords(stats.pace)}`}</span>
      </div>
      <div className="card stat" style={tileStyle}>
        <span className="stat-value">{stats.fillers}</span>
        <span className="fb-viz" aria-hidden="true">
          {Array.from({ length: Math.min(stats.fillers, MAX_TICKS) }, (_, index) => <i key={index} className="fb-tick"></i>)}
        </span>
        <span className={noteClass}>{fillerCaption(stats.fillers_per_minute)}</span>
      </div>
      <div className="card stat" style={tileStyle}>
        <span className="stat-value">{stats.long_pauses}</span>
        <span className="fb-viz" aria-hidden="true">
          {Array.from({ length: Math.min(stats.long_pauses, MAX_BLOCKS) }, (_, index) => <i key={index} className="fb-block"></i>)}
        </span>
        <span className={noteClass}>{longPauseCaption(stats.long_pauses, stats.longest_pause_ms, unitSpace)}</span>
      </div>
      <div className="card stat" style={tileStyle}>
        <span className="stat-value">{`${stats.on_script}%`}</span>
        <span className="fb-viz">
          <Meter as="span" className="grow" value={stats.on_script} label={`${stats.on_script}% of the script was read`} />
        </span>
        <span className={noteClass}>On script</span>
      </div>
    </div>
  );
}

/** The coach's fixes as folds, the first open: what happened, then the drill. */
function Improvements({ improvements }: { improvements: { title: string; detail: string; drill: string }[] }) {
  return (
    <div>
      {improvements.map((item, index) => (
        <Fold
          key={index}
          open={index === 0}
          chevronClassName="fb-chev"
          summary={<span className="row" style={{ "--gap": "12px" }}><span className="index">{index + 1}</span>{item.title}</span>}
        >
          <div className="fold-body stack" style={{ "--gap": "10px", paddingLeft: "38px" }}>
            <p className="quote">{item.detail}</p>
            {/* One text node after the label, as on the artboard, so the line sets the same way. */}
            <p className="small fb-drill"><span className="strong">Drill:</span>{` ${item.drill}`}</p>
          </div>
        </Fold>
      ))}
    </div>
  );
}

/** The transcript with each counted filler and long pause marked where it happened. */
function transcriptNodes(pieces: TranscriptPiece[], unitSpace: string): ReactNode[] {
  return pieces.flatMap((piece, index) => {
    const node: ReactNode = piece.kind === "text"
      ? piece.text
      : piece.kind === "filler"
        ? <mark key={index} className="fb-said">{piece.text}</mark>
        : <mark key={index} className="fb-gap">{`${(piece.duration_ms / 1000).toFixed(1)}${unitSpace}s${unitSpace}pause`}</mark>;
    const next = pieces[index + 1];
    const joined = next?.kind === "text" && /^[.,!?;:…]/.test(next.text);
    return next && !joined ? [node, " "] : [node];
  });
}
