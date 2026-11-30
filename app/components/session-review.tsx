"use client";

import type { CSSProperties, ReactNode } from "react";
import { formatDuration } from "@/lib/format";
import { lengthNote, lengthScaleSeconds, percentOf, shareOf, spokenDuration } from "@/lib/session-format";
import { ArrowRightIcon, PlayIcon, RefreshIcon } from "./ui/icons";
import { Meter } from "./ui/meter";
import { Rundown, SESSION_STEPS } from "./ui/rundown";
import { SessionBar } from "./ui/session-bar";
import { CamFigure } from "./session-parts";
import { useTakePlayer } from "./session-player";

/** The recorded take fills the frame, under the chip, the play button and the scrubber. */
const TAKE_VIDEO: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" };

/**
 * Review (drawn for the phone only): watch the take that was just recorded, then save it or record
 * it again. On a large screen it sits in the centred phone column until its large-screen board is approved.
 */
export function SessionReview({
  takeLabel,
  mediaUrl,
  video,
  durationMs,
  targetSeconds,
  saving,
  onSave,
  onRetake,
  alert,
}: {
  /** "Day 9, take 1". */
  takeLabel: string;
  /** The take, held in the browser until it is saved. */
  mediaUrl: string;
  video: boolean;
  durationMs: number;
  targetSeconds: number;
  /** The take is uploading: both actions wait. */
  saving: boolean;
  onSave: () => void;
  onRetake: () => void;
  alert: ReactNode;
}) {
  const player = useTakePlayer();
  const scale = lengthScaleSeconds(targetSeconds);
  const durationSeconds = Math.round(durationMs / 1000);
  const target = percentOf(targetSeconds, scale);
  return (
    // The artboard is one 844px frame tall; in the app the screen is one window tall.
    <div className="s30 phone is-studio phone-column" style={{ height: "100dvh" }}>
      <SessionBar backHref="/today" backLabel="Today" label={takeLabel} />
      <Rundown steps={SESSION_STEPS} current={2} label="Session steps" />

      <main className="screen" style={{ "--gap": "12px", padding: "18px 20px 12px" }}>
        <div className="cam" style={{ flex: "1 1 auto", minHeight: "0" }}>
          <CamFigure viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice" />
          {video
            ? <video {...player.mediaProps} src={mediaUrl} preload="metadata" playsInline style={TAKE_VIDEO} onClick={player.toggle} />
            : <audio {...player.mediaProps} src={mediaUrl} preload="metadata" />}
          <span className="over chip chip-over" style={{ left: "14px", top: "14px" }}><span className="tally is-off"></span>Not saved</span>
          {!player.playing && (
            <button className="over playbtn" type="button" style={{ left: "50%", top: "50%", margin: "-44px 0 0 -32px" }} aria-label="Play the take" onClick={player.toggle}>
              <PlayIcon className="is-l" />
            </button>
          )}
          <div className="over rv-scrub" style={{ left: "12px", right: "12px", bottom: "12px" }}>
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
        </div>

        <section className="card stack" style={{ "--gap": "12px", padding: "16px 20px 18px" }} aria-label="Length of the take">
          <div className="row between is-base">
            <span className="stat-value">{formatDuration(durationMs)}</span>
            <span className="small muted">{lengthNote(durationMs, targetSeconds)}</span>
          </div>
          <div className="vs90" role="img" aria-label={`The take is ${spokenDuration(durationMs)}, the target is ${spokenDuration(targetSeconds * 1000)}`}>
            <span className="vs90-label" style={{ left: target }}>{formatDuration(targetSeconds * 1000)}</span>
            <Meter value={shareOf(durationMs / 1000, scale)} />
            <span className="vs90-target" style={{ left: target }}></span>
          </div>
        </section>
      </main>

      <div className="dock">
        <button className="btn btn-air btn-lg btn-block" type="button" disabled={saving} onClick={onSave}>
          Save this take<ArrowRightIcon />
        </button>
        <button className="btn btn-line btn-block" type="button" disabled={saving} onClick={onRetake}>
          <RefreshIcon className="is-s" />Retake
        </button>
        <p className="caption center">Unsaved takes are lost when you leave.</p>
      </div>
      {alert}
    </div>
  );
}
