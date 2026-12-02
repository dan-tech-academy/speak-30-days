"use client";

import Link from "./ui/link";
import { useEffect, type CSSProperties } from "react";
import type { TakeView } from "@/lib/journeys";
import { formatDuration } from "@/lib/format";
import { spokenDuration } from "@/lib/session-format";
import { ChevronLeftIcon } from "./ui/icons";
import { Meter } from "./ui/meter";
import { Rundown, SESSION_STEPS } from "./ui/rundown";
import { SessionBar } from "./ui/session-bar";
import { CamFigure, ClockDigits } from "./session-parts";
import { useTakePlayer } from "./session-player";
import { PlayButton, TakeMedia, Ticks, Timeline } from "./session-feedback-player";
import type { FeedbackProgress } from "./session-feedback-progress";

export type PendingProps = {
  view: TakeView;
  /** "Day 9, take 1". */
  label: string;
  links: { done: string; prep: string };
  progress: FeedbackProgress;
  /** Told when the take starts or stops playing, so the step does not redraw over it. */
  onWatching: (playing: boolean) => void;
};

/** The layout's player, which reports whether it plays. */
function useWatchedPlayer(onWatching: (playing: boolean) => void) {
  const player = useTakePlayer();
  const { playing } = player;
  useEffect(() => {
    onWatching(playing);
  }, [playing, onWatching]);
  return player;
}

/** No marks on the timeline until the analysis is in. */
const NO_MARKS = [] as const;

/** The counting clock of the analysis, each digit in its own cell. */
function WritingClock({ seconds, style }: { seconds: number; style: CSSProperties }) {
  const ms = seconds * 1000;
  return (
    <span className="timecode digits" role="timer" aria-label={formatDuration(ms)} style={style}>
      <ClockDigits ms={ms} />
    </span>
  );
}

function WritingMeter({ percent }: { percent: number }) {
  return (
    <Meter
      className="m-shimmer"
      value={percent}
      label="Feedback writing progress"
      progress={{ now: percent, max: 100 }}
      fillStyle={{ background: "var(--accent-text)" }}
    />
  );
}

/**
 * FeedbackProcessing and FeedbackFailed (phone): the step after saving while the AI coach writes, or
 * after it could not. The take can be watched meanwhile; the coach's parts appear once it is ready.
 */
export function PhoneFeedbackPending({ view, label, links, progress, onWatching }: PendingProps) {
  const player = useWatchedPlayer(onWatching);
  const durationMs = view.take.duration_ms ?? 0;
  return (
    <div className="s30 phone only-phone">
      <SessionBar backHref="/today" backLabel="Today" label={label} />
      <Rundown steps={SESSION_STEPS} current={3} label="Session steps" />

      <main className="screen" style={{ "--gap": "32px", paddingTop: "26px" }}>
        <h1 className="sr-only">{`AI coach feedback for ${label}`}</h1>

        {progress.phase === "writing" ? (
          <section className="slate is-studio stack m-lit" style={{ "--gap": "14px", padding: "26px 22px" }} role="status" aria-labelledby="fp-title">
            <div className="row between is-top" style={{ "--gap": "16px" }}>
              <h2 id="fp-title" className="title m-glow">The AI coach is writing your feedback</h2>
              <WritingClock seconds={progress.seconds} style={{ paddingTop: "3px" }} />
            </div>
            <WritingMeter percent={progress.percent} />
          </section>
        ) : (
          <section className="slate is-studio stack" style={{ "--gap": "18px" }} role="alert" aria-labelledby="fp-failed">
            <div className="stack" style={{ "--gap": "8px" }}>
              <h2 id="fp-failed" className="display d-m">The AI coach couldn’t write your feedback.</h2>
              <p className="muted">Your take is saved.</p>
            </div>
            <button className="btn btn-ink btn-lg btn-block" type="button" onClick={progress.retry}>Try again</button>
          </section>
        )}

        <section className="stack" style={{ "--gap": "14px" }} aria-labelledby="replay-title">
          <h2 id="replay-title" className="display d-s">Listen back</h2>
          <div className="card stack" style={{ "--gap": "14px", padding: "10px 10px 18px" }}>
            <div className="cam m-replay" style={{ aspectRatio: "16 / 9", borderRadius: "16px" }}>
              <CamFigure viewBox="0 17 100 56.25" preserveAspectRatio="xMidYMid slice" />
              <TakeMedia view={view} player={player} />
              <PlayButton player={player} />
            </div>
            <div className="stack" style={{ "--gap": "4px", padding: "0 10px" }}>
              <Timeline durationMs={durationMs} marks={NO_MARKS} label={`Timeline of ${spokenDuration(durationMs)}`} positionMs={player.positionMs} />
              <Ticks durationMs={durationMs} />
            </div>
          </div>
        </section>
      </main>

      <div className="dock is-sticky">
        <Link className="btn btn-air btn-lg btn-block m-sheen" href={links.done}>Done for today</Link>
        <Link className="btn btn-line btn-block" href={links.prep}>Record another take</Link>
      </div>
    </div>
  );
}

/** DeskFeedbackProcessing and DeskFeedbackFailed: the same step on a large screen. */
export function DeskFeedbackPending({ view, label, links, progress, onWatching }: PendingProps) {
  const player = useWatchedPlayer(onWatching);
  const durationMs = view.take.duration_ms ?? 0;
  return (
    <div className="s30 only-desk">
      <div className="dfp-page">
        <header className="df-top">
          <Link className="btn btn-quiet btn-sm" href="/today"><ChevronLeftIcon className="is-s" />Today</Link>
          <Rundown steps={SESSION_STEPS} current={3} label="Session steps" />
          <span className="label">{label}</span>
        </header>

        <main className="a-main stack" style={{ "--gap": "36px" }}>
          <h1 className="sr-only">{`AI coach feedback for ${label}`}</h1>

          <div className="df-cols">
            <section className="stack" style={{ "--gap": "14px" }} aria-labelledby="dfp-replay">
              <h2 id="dfp-replay" className="display d-s">Listen back</h2>
              <div className="card df-player">
                <div className="cam m-replay" style={{ aspectRatio: "16 / 9", borderRadius: "22px" }}>
                  <CamFigure viewBox="0 17 100 56.25" preserveAspectRatio="xMidYMid slice" />
                  <TakeMedia view={view} player={player} />
                  <PlayButton player={player} />
                  <span className="over chip chip-over timecode" style={{ right: "20px", bottom: "20px", minHeight: "30px", fontSize: "13px" }}>
                    {formatDuration(durationMs)}
                  </span>
                </div>
                <div className="stack" style={{ "--gap": "6px", padding: "0 10px" }}>
                  <Timeline durationMs={durationMs} marks={NO_MARKS} label={`Timeline of ${spokenDuration(durationMs)}`} positionMs={player.positionMs} />
                  <Ticks durationMs={durationMs} />
                </div>
              </div>
            </section>

            <div className="dfp-side">
              {progress.phase === "writing" ? (
                <section className="slate is-studio dfp-tile m-lit" role="status" aria-labelledby="dfp-status">
                  <div className="row between is-top" style={{ "--gap": "20px" }}>
                    <h2 id="dfp-status" className="display dfp-title m-glow">The AI coach is writing your feedback</h2>
                    <WritingClock seconds={progress.seconds} style={{ paddingTop: "6px", fontSize: "16px" }} />
                  </div>
                  <WritingMeter percent={progress.percent} />
                </section>
              ) : (
                <section className="slate is-studio dfp-tile" role="alert" aria-labelledby="dfp-failed">
                  <div className="stack" style={{ "--gap": "10px" }}>
                    <h2 id="dfp-failed" className="display dfp-title">The AI coach couldn’t write your feedback.</h2>
                    <p className="muted">Your take is saved.</p>
                  </div>
                  <button className="btn btn-ink btn-lg" type="button" style={{ alignSelf: "flex-start", minWidth: "220px" }} onClick={progress.retry}>
                    Try again
                  </button>
                </section>
              )}
              <div className="row wrap" style={{ "--gap": "10px" }}>
                <Link className="btn btn-air btn-lg m-sheen" href={links.done}>Done for today</Link>
                <Link className="btn btn-line btn-lg" href={links.prep}>Record another take</Link>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
