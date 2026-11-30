"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { formatDuration } from "@/lib/format";
import { lengthNote, lengthScaleSeconds, percentOf, shareOf, spokenDuration } from "@/lib/session-format";
import { AlertIcon } from "./recording-icons";
import { ArrowRightIcon, ChevronLeftIcon, PlayIcon, RefreshIcon } from "./ui/icons";
import { Meter } from "./ui/meter";
import { Rundown, SESSION_STEPS } from "./ui/rundown";
import { SessionBar } from "./ui/session-bar";
import { CamFigure } from "./session-parts";
import { useTakePlayer } from "./session-player";

/** The recorded take fills the frame, under the chip, the play button and the scrubber. */
const TAKE_VIDEO: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" };

/** Why the last save did not go through, as the Review boards draw it: the upload failed, or the storage is full. */
export type SaveProblem = "failed" | "full";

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
  /** A tile in place of the length tile after a save that failed; "Save this take" tries again. */
  problem: SaveProblem | null;
  onSave: () => void;
  onRetake: () => void;
  /** The screen-reader-only line for an error no tile shows. */
  alert: ReactNode;
};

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

/** The line of the storage tile; "See Pro" opens the upgrade screen in a new tab, so this take stays here unsaved. */
function StorageLine() {
  return (
    <p className="small muted">
      Delete older takes or go Pro for 50 GB.{" "}
      <a className="link" href="/pro" target="_blank" rel="noopener" style={{ whiteSpace: "nowrap" }}>See Pro</a>
    </p>
  );
}

/** The scrubber over the take: the position, the range and the take's length. */
function Scrubber({ player, durationMs, style }: { player: ReturnType<typeof useTakePlayer>; durationMs: number; style: CSSProperties }) {
  const durationSeconds = Math.round(durationMs / 1000);
  return (
    <div className="over rv-scrub" style={style}>
      <span className="timecode" style={{ fontSize: "12.5px" }}>{formatDuration(player.positionMs)}</span>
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

/** The blue button, or while saving the share sent; Retake waits until the save ends. */
function SaveActions({ props, waitClass }: { props: ReviewProps; waitClass: string }) {
  if (props.saving) {
    return (
      <button className={`btn btn-line btn-lg btn-block ${waitClass}`} type="button" disabled aria-live="polite">
        {`Saving ${props.savingPercent}%`}
      </button>
    );
  }
  return (
    <>
      <button className="btn btn-air btn-lg btn-block" type="button" onClick={props.onSave}>
        Save this take<ArrowRightIcon />
      </button>
      <button className="btn btn-line btn-block" type="button" onClick={props.onRetake}>
        <RefreshIcon className="is-s" />Retake
      </button>
    </>
  );
}

/** Review on a phone (Review, ReviewSaving, ReviewSaveFailed, ReviewStorageFull): watch the take, then save it or record it again. */
export function SessionReview(props: ReviewProps) {
  const player = useTakePlayer();
  const { length, note, bars } = lengthParts(props.durationMs, props.targetSeconds);
  return (
    // The artboard is one 844px frame tall; in the app the screen is one window tall.
    <div className="s30 phone is-studio" style={{ height: "100dvh" }}>
      <SessionBar backHref="/today" backLabel="Today" label={props.takeLabel} />
      <Rundown steps={SESSION_STEPS} current={2} label="Session steps" />

      <main className="screen" style={{ "--gap": "12px", padding: "18px 20px 12px" }}>
        <div className="cam" style={{ flex: "1 1 auto", minHeight: "0" }}>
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
          <section className="card stack" style={{ "--gap": "12px", padding: "16px 20px 18px" }} aria-label="Length of the take">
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
        {props.problem === "full" && (
          <section className="card stack" style={{ "--gap": "6px", padding: "16px 20px 18px" }} role="alert">
            <p className="title rs-why"><AlertIcon />Your storage is full.</p>
            <StorageLine />
          </section>
        )}
      </main>

      <div className="dock">
        <SaveActions props={props} waitClass="rs-wait" />
        <p className="caption center">Unsaved takes are lost when you leave.</p>
      </div>
      {props.alert}
    </div>
  );
}

/** Review on a large screen (DeskReview and its saving, failed and storage-full states). */
export function SessionDeskReview(props: ReviewProps) {
  const player = useTakePlayer();
  const { length, note, bars } = lengthParts(props.durationMs, props.targetSeconds);
  return (
    <div className="s30 is-studio">
      <div className="st-shell">
        <header className="st-top">
          <Link className="btn btn-quiet btn-sm" href="/today"><ChevronLeftIcon className="is-s" />Today</Link>
          <Rundown steps={SESSION_STEPS} current={2} label="Session steps" />
          <span className="label">{props.takeLabel}</span>
        </header>

        <main className="st-body">
          <section className="cam st-stage" aria-label="Your take">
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
              <section className="stack" style={{ "--gap": "16px" }} aria-label="Length of the take">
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
            {props.problem === "full" && (
              <section className="stack" style={{ "--gap": "6px" }} role="alert">
                <p className="title dr-why"><AlertIcon />Your storage is full.</p>
                <StorageLine />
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
