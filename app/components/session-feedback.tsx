"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { ReadyFeedback } from "@/lib/feedback-view";
import type { TakeView } from "@/lib/journeys";
import type { TranscriptPiece } from "@/lib/speech-metrics";
import { formatDuration, rateUnitLabel, withLabel } from "@/lib/format";
import {
  fillerCaption, longPauseCaption, paceGauge, paceGaugeLabel, paceWords, percentOf, spokenRateUnit, timelineLabel,
} from "@/lib/session-format";
import { ChevronLeftIcon, PlayIcon } from "./ui/icons";
import { Fold } from "./ui/fold";
import { Meter } from "./ui/meter";
import { Rundown, SESSION_STEPS } from "./ui/rundown";
import { SessionBar } from "./ui/session-bar";
import { CamFigure, SessionAlert } from "./session-parts";
import { useTakePlayer } from "./session-player";
import { usePrefetchNextScript } from "./session-prefetch";

const POLL_MS = 4000;
/** No-break space: the phone artboard keeps a number and its unit together ("2.1 s"). */
const NBSP = " ";
/** As many filler ticks and pause blocks as a stat tile holds on a phone. */
const MAX_TICKS = 12;
const MAX_BLOCKS = 8;

type Player = ReturnType<typeof useTakePlayer>;

/** The take's video or audio fills the player frame; tapping a playing video pauses it. */
const TAKE_VIDEO: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" };

/**
 * Feedback (phone) and DeskFeedback (large screen) for one take: both markups, and the window's width
 * shows one. While the analysis is not ready the step asks for it once, checks on it every 4 seconds
 * and redraws when it is done; the states in between are not drawn yet, so the screen keeps its bar,
 * steps and actions, and an error is announced to assistive technology only.
 */
export function SessionFeedback({ view }: { view: TakeView }) {
  const router = useRouter();
  const status = view.feedback.status;
  const takeId = view.take.id;
  const [requestError, setRequestError] = useState<string | null>(null);
  const requestedRef = useRef(false);

  usePrefetchNextScript(view.journey.id, view.day.day_number < view.journey.days ? view.day.day_number + 1 : null);

  // A take without an analysis gets one, as the step after saving always did.
  useEffect(() => {
    if (status !== "none" || requestedRef.current) return;
    requestedRef.current = true;
    void (async () => {
      try {
        const response = await fetch(`/api/recordings/${takeId}/feedback`, { method: "POST" });
        const result = await response.json().catch(() => ({})) as { error?: string | null };
        if (response.ok || result.error === "feedback_in_progress") router.refresh();
        else setRequestError(result.error || "feedback_request_failed");
      } catch {
        setRequestError("feedback_request_failed");
      }
    })();
  }, [status, takeId, router]);

  useEffect(() => {
    if (status !== "processing") return;
    let active = true;
    const timer = window.setInterval(() => {
      void fetch(`/api/recordings/${takeId}/feedback`)
        .then(async (response) => {
          const result = await response.json().catch(() => null) as { status?: string | null } | null;
          if (active && response.ok && result && result.status !== "processing") router.refresh();
        })
        .catch(() => undefined);
    }, POLL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [status, takeId, router]);

  const ready = view.feedback.status === "ready" ? view.feedback : null;
  const storedError = view.feedback.status === "failed"
    ? view.feedback.error || "feedback_request_failed"
    : ready && !ready.coach ? ready.error : null;
  const alert = <SessionAlert code={requestError ?? storedError} />;
  const label = `Day ${view.day.day_number}, take ${view.take.take_number}`;
  const links = {
    done: `/today?done=${view.journey.id}`,
    prep: `/journeys/${view.journey.id}/day/${view.day.day_number}/prep`,
  };
  return (
    <>
      <PhoneFeedback view={view} ready={ready} label={label} links={links} alert={alert} />
      <DeskFeedback view={view} ready={ready} label={label} links={links} alert={alert} />
    </>
  );
}

type LayoutProps = {
  view: TakeView;
  ready: ReadyFeedback | null;
  /** "Day 9, take 1". */
  label: string;
  links: { done: string; prep: string };
  alert: ReactNode;
};

function PhoneFeedback({ view, ready, label, links, alert }: LayoutProps) {
  const coach = ready?.coach ?? null;
  return (
    <div className="s30 phone only-phone">
      <SessionBar backHref="/today" backLabel="Today" label={label} />
      <Rundown steps={SESSION_STEPS} current={3} label="Session steps" />

      <main className="screen" style={{ "--gap": "32px", paddingTop: "26px" }}>
        <h1 className="sr-only">{`AI coach feedback for ${label}`}</h1>

        {coach && <p className="lead strong">{coach.summary}</p>}

        {coach && (
          <section className="slate is-studio" style={{ marginTop: "-8px", padding: "26px 22px" }} aria-labelledby="one-thing">
            <h2 id="one-thing" className="display d-m">{withLabel("Tomorrow", coach.tip)}</h2>
          </section>
        )}

        {ready && <PhoneListenBack view={view} ready={ready} />}

        {ready && (
          <section className="stack" style={{ "--gap": "14px" }} aria-labelledby="numbers-title">
            <h2 id="numbers-title" className="display d-s">Your Stats</h2>
            <Stats view={view} ready={ready} tileStyle={{ padding: "16px" }} noteClass="caption" unitSpace={NBSP} />
          </section>
        )}

        {coach && coach.improvements.length > 0 && (
          <section className="stack" style={{ "--gap": "14px" }} aria-labelledby="fixes-title">
            <h2 id="fixes-title" className="display d-s">Improvements</h2>
            <Improvements improvements={coach.improvements} />
          </section>
        )}

        {ready && ready.transcript.length > 0 && (
          <Fold summary="Transcript" chevronClassName="fb-chev">
            <div className="fold-body">
              <p className="small muted" style={{ lineHeight: "1.75" }}>{transcriptNodes(ready.transcript, NBSP)}</p>
            </div>
          </Fold>
        )}
      </main>

      <div className="dock is-sticky">
        <Link className="btn btn-air btn-lg btn-block" href={links.done}>Done for today</Link>
        <Link className="btn btn-line btn-block" href={links.prep}>Record another take</Link>
      </div>
      {alert}
    </div>
  );
}

function DeskFeedback({ view, ready, label, links, alert }: LayoutProps) {
  const coach = ready?.coach ?? null;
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
            {coach && <p className="df-summary">{coach.summary}</p>}
            <div className="row wrap" style={{ "--gap": "10px", marginTop: "auto" }}>
              <Link className="btn btn-air btn-lg" href={links.done}>Done for today</Link>
              <Link className="btn btn-line btn-lg" href={links.prep}>Record another take</Link>
            </div>
          </section>
          {coach && (
            <section className="slate is-studio df-one" aria-labelledby="df-one">
              <h2 id="df-one" className="display df-one-title">{withLabel("Tomorrow", coach.tip)}</h2>
            </section>
          )}
        </div>

        {ready && (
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
            </div>
          </div>
        )}
      </main>
      {alert}
    </div>
  );
}

/** The take's video or audio, under the play button of the player frame. */
function TakeMedia({ view, player }: { view: TakeView; player: Player }) {
  const src = `/api/recordings/${view.take.id}/media`;
  return view.take.kind === "video"
    ? <video {...player.mediaProps} src={src} preload="metadata" playsInline style={TAKE_VIDEO} onClick={player.toggle} />
    : <audio {...player.mediaProps} src={src} preload="metadata" />;
}

function PlayButton({ player }: { player: Player }) {
  if (player.playing) return null;
  return (
    <button className="over playbtn" type="button" style={{ left: "50%", top: "50%", margin: "-32px 0 0 -32px" }} aria-label="Play the take" onClick={player.toggle}>
      <PlayIcon className="is-l" />
    </button>
  );
}

/** The marked timeline: fillers and long pauses at their place in the take, and how far it has played. */
function Timeline({ ready, positionMs, pauseMinWidth }: { ready: ReadyFeedback; positionMs: number; pauseMinWidth?: string }) {
  const duration = ready.duration_ms;
  return (
    <div className="tl" role="img" aria-label={timelineLabel(duration, ready.marks)}>
      <span className="tl-track"></span>
      {positionMs > 0 && <span className="tl-played" style={{ width: percentOf(positionMs, duration) }}></span>}
      {ready.marks.map((mark, index) => (mark.kind === "filler"
        ? <span key={index} className="mk-filler" style={{ left: percentOf(mark.start_ms, duration) }}></span>
        : <span key={index} className="mk-pause" style={{ left: percentOf(mark.start_ms, duration), width: percentOf(mark.duration_ms, duration), ...(pauseMinWidth ? { minWidth: pauseMinWidth } : null) }}></span>))}
    </div>
  );
}

function Ticks({ ready }: { ready: ReadyFeedback }) {
  const duration = ready.duration_ms;
  return (
    <div className="row between">
      <span className="timecode faint" style={{ fontSize: "12px" }}>{formatDuration(0)}</span>
      <span className="timecode faint" style={{ fontSize: "12px" }}>{formatDuration(duration / 2)}</span>
      <span className="timecode faint" style={{ fontSize: "12px" }}>{formatDuration(duration)}</span>
    </div>
  );
}

function Legend({ ready, gap, paddingTop }: { ready: ReadyFeedback; gap: string; paddingTop: string }) {
  return (
    <div className="row wrap" style={{ "--gap": gap, paddingTop }}>
      <span className="key">Filler words<span className="strong">{ready.stats.fillers}</span></span>
      <span className="key is-pause">Long pauses<span className="strong">{ready.stats.long_pauses}</span></span>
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
          <Timeline ready={ready} positionMs={player.positionMs} pauseMinWidth="8px" />
          <Ticks ready={ready} />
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
          <Timeline ready={ready} positionMs={player.positionMs} />
          <Ticks ready={ready} />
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
