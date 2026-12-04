"use client";

import Link from "./ui/link";
import { useCallback, type CSSProperties, type ReactNode } from "react";
import { formatDuration } from "@/lib/format";
import { lengthNote, lengthScaleSeconds, percentOf, shareOf, spokenDuration } from "@/lib/session-format";
import { AlertIcon, ArrowRightIcon, CheckIcon, ChevronLeftIcon, PlayIcon, RefreshIcon } from "./ui/icons";
import { Meter } from "./ui/meter";
import { Rundown, SESSION_STEPS } from "./ui/rundown";
import { SessionBar } from "./ui/session-bar";
import { countUpWithin } from "./motion";
import { CamFigure, ClockDigits } from "./session-parts";
import { useTakePlayer } from "./session-player";
import { useHeightGlide } from "./use-height-glide";

/** The recorded take fills the frame, under the chip, the play button and the scrubber. */
const TAKE_VIDEO: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" };

/**
 * Why the last save did not go through, as the Review boards draw it: the upload failed
 * (ReviewSaveFailed), or the storage is full, on Free (ReviewStorageFull) or on Pro (ReviewStorageFullPro).
 */
export type SaveProblem = "failed" | "full" | "full-pro";

/** The save errors drawn as "The take didn’t save."; Save this take tries them again. */
const SAVE_FAILURES = new Set(["recording_prepare_error", "recording_save_error", "upload_failed"]);

/** The tile an error of the save shows in place of the length, or null for an error no tile draws. */
export function saveProblem(error: string | null, isPro: boolean): SaveProblem | null {
  if (error === null) return null;
  if (SAVE_FAILURES.has(error)) return "failed";
  if (error === "quota_exceeded") return isPro ? "full-pro" : "full";
  return null;
}

export type ReviewProps = {
  /** "Day 9, take 1". */
  takeLabel: string;
  /** The take, held in the browser until it is saved. */
  mediaUrl: string;
  video: boolean;
  durationMs: number;
  targetSeconds: number;
  /** The take is uploading: the blue button shows the share sent and Retake is hidden. */
  saving: boolean;
  /** Whole percents of the save sent so far ("Saving 64%"). */
  savingPercent: number;
  /** The save went through and the take's page is loading: the button says "Saved". */
  saved?: boolean;
  /** A tile in place of the length tile after a save that failed; "Save this take" tries again. */
  problem: SaveProblem | null;
  /** The journey's takes, which a Pro member with a full storage opens to delete older ones. */
  takesHref: string;
  onSave: () => void;
  onRetake: () => void;
  /** The screen-reader-only line for an error no tile shows. */
  alert: ReactNode;
};

/**
 * Counts up the take's length as its tile appears: Review opens in place of the studio, not as a new page, so the
 * page's own count does not reach it.
 */
function useLengthCount() {
  return useCallback((tile: HTMLElement | null) => (tile ? countUpWithin(tile) : undefined), []);
}

/** The take's length against the journey's target: the number, its note and the bar with the target mark. */
function lengthParts(durationMs: number, targetSeconds: number) {
  const scale = lengthScaleSeconds(targetSeconds);
  const target = percentOf(targetSeconds, scale);
  const length = formatDuration(durationMs);
  const note = lengthNote(durationMs, targetSeconds);
  const bars = (
    <div className="vs90" role="img" aria-label={`The take is ${spokenDuration(durationMs)}, the target is ${spokenDuration(targetSeconds * 1000)}`}>
      <span className="vs90-label" style={{ left: target }}>{formatDuration(targetSeconds * 1000)}</span>
      <Meter value={shareOf(durationMs / 1000, scale)} />
      <span className="vs90-target" style={{ left: target }}></span>
    </div>
  );
  return { length, note, bars };
}

/**
 * The line of the storage tile: "See Pro" on Free, "See takes" (the journey's takes) on Pro. The link
 * opens in a new tab, so this take stays here unsaved.
 */
function StorageLine({ pro, takesHref }: { pro: boolean; takesHref: string }) {
  if (pro) {
    return (
      <p className="small muted">
        Delete older takes to save this one.{" "}
        <a className="link" href={takesHref} target="_blank" rel="noopener" style={{ whiteSpace: "nowrap" }}>See takes</a>
      </p>
    );
  }
  return (
    <p className="small muted">
      Delete older takes or go Pro for unlimited storage.{" "}
      <a className="link" href="/pro" target="_blank" rel="noopener" style={{ whiteSpace: "nowrap" }}>See Pro</a>
    </p>
  );
}

/** The storage tile shows on Free and on Pro, with the line of the member's plan. */
function isStorageFull(problem: SaveProblem | null): boolean {
  return problem === "full" || problem === "full-pro";
}

/** The scrubber over the take: the position, the range and the take's length. */
function Scrubber({ player, durationMs, style }: { player: ReturnType<typeof useTakePlayer>; durationMs: number; style: CSSProperties }) {
  const durationSeconds = Math.round(durationMs / 1000);
  return (
    <div className="over rv-scrub" style={style}>
      <span className="timecode digits" style={{ fontSize: "12.5px" }}><ClockDigits ms={player.positionMs} /></span>
      <input
        className="rv-range"
        type="range"
        min="0"
        max={durationSeconds}
        step="1"
        value={Math.min(durationSeconds, Math.floor(player.positionMs / 1000))}
        onChange={(event) => player.seek(Number(event.currentTarget.value) * 1000)}
        aria-label="Playback position"
      />
      <span className="timecode" style={{ fontSize: "12.5px" }}>{formatDuration(durationMs)}</span>
    </div>
  );
}

function TakeMedia({ player, mediaUrl, video }: { player: ReturnType<typeof useTakePlayer>; mediaUrl: string; video: boolean }) {
  return video
    ? <video {...player.mediaProps} src={mediaUrl} preload="metadata" playsInline style={TAKE_VIDEO} onClick={player.toggle} />
    : <audio {...player.mediaProps} src={mediaUrl} preload="metadata" />;
}

/**
 * The blue button, or while saving the share sent, then "Saved" with its check while the take's page loads;
 * Retake waits until the save ends.
 */
function SaveActions({ props, waitClass }: { props: ReviewProps; waitClass: string }) {
  if (props.saving && props.saved) {
    return (
      <button className="btn btn-line btn-lg btn-block m-status m-in is-saved" type="button" disabled aria-live="polite">
        <CheckIcon className="m-check" />Saved
      </button>
    );
  }
  if (props.saving) {
    return (
      <button className={`btn btn-line btn-lg btn-block m-status m-progress m-in ${waitClass}`} type="button" disabled aria-live="polite" style={{ "--m-p": `${props.savingPercent}%` }}>
        {`Saving ${props.savingPercent}%`}
      </button>
    );
  }
  return (
    <>
      <button className="btn btn-air btn-lg btn-block m-sheen" type="button" onClick={props.onSave}>
        Save this take<ArrowRightIcon />
      </button>
      <button className="btn btn-line btn-block" type="button" onClick={props.onRetake}>
        <RefreshIcon className="is-s" />Retake
      </button>
    </>
  );
}

/**
 * Review on a phone (Review, ReviewSaving, ReviewSaveFailed, ReviewStorageFull, ReviewStorageFullPro):
 * watch the take, then save it or record it again.
 */
export function SessionReview(props: ReviewProps) {
  const player = useTakePlayer();
  const { length, note, bars } = lengthParts(props.durationMs, props.targetSeconds);
  const countUp = useLengthCount();
  // Retake leaves the dock while the take saves: the dock eases to its new height, and the take with it.
  const glide = useHeightGlide(`${props.saving}:${props.saved}`);
  return (
    // The artboard is one 844px frame tall; in the app the screen is one window tall.
    <div className="s30 phone is-studio" style={{ height: "100dvh" }}>
      <SessionBar backHref="/today" backLabel="Today" label={props.takeLabel} />
      <Rundown steps={SESSION_STEPS} current={2} label="Session steps" />

      <main className="screen" style={{ "--gap": "12px", padding: "18px 20px 12px" }}>
        <div className="cam m-take" style={{ flex: "1 1 auto", minHeight: "0" }}>
          <CamFigure viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice" />
          <TakeMedia player={player} mediaUrl={props.mediaUrl} video={props.video} />
          <span className="over chip chip-over" style={{ left: "14px", top: "14px" }}><span className="tally is-off"></span>Not saved</span>
          {!player.playing && (
            <button className="over playbtn" type="button" style={{ left: "50%", top: "50%", margin: "-44px 0 0 -32px" }} aria-label="Play the take" onClick={player.toggle}>
              <PlayIcon className="is-l" />
            </button>
          )}
          <Scrubber player={player} durationMs={props.durationMs} style={{ left: "12px", right: "12px", bottom: "12px" }} />
        </div>

        {props.problem === null && (
          <section ref={countUp} className="card stack" style={{ "--gap": "12px", padding: "16px 20px 18px" }} aria-label="Length of the take">
            <div className="row between is-base">
              <span className="stat-value">{length}</span>
              <span className="small muted">{note}</span>
            </div>
            {bars}
          </section>
        )}
        {props.problem === "failed" && (
          <section className="card stack" style={{ "--gap": "6px", padding: "16px 20px 18px" }} role="alert">
            <p className="title rs-why"><AlertIcon />The take didn’t save.</p>
            <p className="small muted">Check your connection, then save it again.</p>
          </section>
        )}
        {isStorageFull(props.problem) && (
          <section className="card stack" style={{ "--gap": "6px", padding: "16px 20px 18px" }} role="alert">
            <p className="title rs-why"><AlertIcon />Your storage is full.</p>
            <StorageLine pro={props.problem === "full-pro"} takesHref={props.takesHref} />
          </section>
        )}
      </main>

      <div ref={glide} className="dock">
        <SaveActions props={props} waitClass="rs-wait" />
        <p className="caption center">Unsaved takes are lost when you leave.</p>
      </div>
      {props.alert}
    </div>
  );
}

/** Review on a large screen (DeskReview and its saving, failed and storage-full states, on Free and on Pro). */
export function SessionDeskReview(props: ReviewProps) {
  const player = useTakePlayer();
  const { length, note, bars } = lengthParts(props.durationMs, props.targetSeconds);
  const countUp = useLengthCount();
  return (
    <div className="s30 is-studio">
      <div className="st-shell">
        <header className="st-top">
          <Link className="btn btn-quiet btn-sm" href="/today"><ChevronLeftIcon className="is-s" />Today</Link>
          <Rundown steps={SESSION_STEPS} current={2} label="Session steps" />
          <span className="label">{props.takeLabel}</span>
        </header>

        <main className="st-body">
          <section className="cam st-stage m-take" aria-label="Your take">
            <CamFigure style={{ inset: "auto 0 0 0", height: "70%" }} viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet" />
            <TakeMedia player={player} mediaUrl={props.mediaUrl} video={props.video} />
            <span className="over chip chip-over" style={{ left: "24px", top: "24px", minHeight: "34px", padding: "0 14px" }}><span className="tally is-off"></span>Not saved</span>
            {!player.playing && (
              <button
                className="over playbtn"
                type="button"
                style={{ left: "50%", top: "50%", width: "76px", height: "76px", margin: "-38px 0 0 -38px" }}
                aria-label="Play the take"
                onClick={player.toggle}
              >
                <PlayIcon className="is-l" />
              </button>
            )}
            <Scrubber player={player} durationMs={props.durationMs} style={{ left: "24px", right: "24px", bottom: "24px" }} />
          </section>

          <aside className="st-rail">
            {props.problem === null && (
              <section ref={countUp} className="stack" style={{ "--gap": "16px" }} aria-label="Length of the take">
                <div className="stack" style={{ "--gap": "4px" }}>
                  <p className="num dr-len">{length}</p>
                  <p className="muted">{note}</p>
                </div>
                {bars}
              </section>
            )}
            {props.problem === "failed" && (
              <section className="stack" style={{ "--gap": "6px" }} role="alert">
                <p className="title dr-why"><AlertIcon />The take didn’t save.</p>
                <p className="small muted">Check your connection, then save it again.</p>
              </section>
            )}
            {isStorageFull(props.problem) && (
              <section className="stack" style={{ "--gap": "6px" }} role="alert">
                <p className="title dr-why"><AlertIcon />Your storage is full.</p>
                <StorageLine pro={props.problem === "full-pro"} takesHref={props.takesHref} />
              </section>
            )}

            <div className="dr-acts">
              <SaveActions props={props} waitClass="dr-wait" />
              <p className="caption center">Unsaved takes are lost when you leave.</p>
            </div>
          </aside>
        </main>
      </div>
      {props.alert}
    </div>
  );
}
