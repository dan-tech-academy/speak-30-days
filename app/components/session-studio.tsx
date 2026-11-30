"use client";

import Link from "next/link";
import type { CSSProperties, KeyboardEvent, ReactNode, Ref } from "react";
import { formatDuration } from "@/lib/format";
import { shareOf, spokenDuration } from "@/lib/session-format";
import { ChevronLeftIcon, CloseIcon, MicIcon, PauseIcon, SettingsIcon } from "./ui/icons";
import { Meter } from "./ui/meter";
import { Rundown, SESSION_STEPS } from "./ui/rundown";
import { CamFigure, ClockDigits } from "./session-parts";
import { VoiceWaveform } from "./voice-waveform";

/** The large-screen teleprompter's text size: the artboard's 30px, in steps of 2 between 15 and 42. */
export const DESK_TEXT_SIZE = { initial: 30, min: 15, max: 42, step: 2 } as const;

/** What both studio layouts show; the recorder owns the state behind it. */
export type StudioProps = {
  /** "only-phone" or "only-desk" while the window's width is not known yet (the server's markup). */
  layoutClass?: string;
  prepHref: string;
  /** "Day 9, take 1". */
  takeLabel: string;
  elapsedSeconds: number;
  /** The journey's take length. */
  targetSeconds: number;
  /** A video take shows the live camera; an audio take keeps the drawn figure. */
  video: boolean;
  videoRef?: (element: HTMLVideoElement | null) => void;
  prompterRef?: Ref<HTMLDivElement>;
  /** The script, with the part already said and the current word marked while the voice is followed. */
  prompter: ReactNode;
  mirrorText: boolean;
  /** The text scrolls with the voice (the default), not with the clock. */
  followingVoice: boolean;
  stream: MediaStream | null;
  pausedScroll: boolean;
  onTogglePause: () => void;
  onStop: () => void;
  /** The screen-reader-only error line. */
  alert: ReactNode;
};

export type DeskStudioProps = StudioProps & {
  onScrollMode: (mode: "voice" | "time") => void;
  /** The teleprompter's text size in pixels. */
  fontSize: number;
  /** -1 for smaller text, 1 for larger. */
  onFontStep: (direction: -1 | 1) => void;
  onToggleMirror: () => void;
};

/** The live camera fills its frame; the preview is mirrored like a mirror, the take itself is not. */
const LIVE_VIDEO: CSSProperties = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  objectFit: "cover",
  transform: "scaleX(-1)",
};

const MIRRORED: CSSProperties = { transform: "scaleX(-1)" };

function classes(base: string, extra?: string): string {
  return extra ? `${base} ${extra}` : base;
}

/**
 * The part of the script the teleprompter shows: as many lines as the artboard draws (five on a phone,
 * three on a large screen), inside the prompter's padding, so a scrolled line is cut at the text's
 * edge and never runs into the padding. The recorder scrolls this block.
 */
function PrompterWindow({ lines, lineHeight, scrollRef, children }: {
  lines: number;
  /** The prompter's line height, in em so it follows the text size. */
  lineHeight: string;
  scrollRef?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <div ref={scrollRef} style={{ position: "relative", maxHeight: `calc(${lines} * ${lineHeight})`, overflow: "hidden" }}>
      {children}
    </div>
  );
}

/** Record on a phone (the Studio artboard). */
export function SessionStudio(props: StudioProps) {
  const { elapsedSeconds, targetSeconds } = props;
  const clock = formatDuration(elapsedSeconds * 1000);
  return (
    // The artboard is one 844px frame tall; in the app the studio is one window tall.
    <div className={classes("s30 phone is-studio", props.layoutClass)} style={{ height: "100dvh" }}>
      <main className="cam" style={{ flex: "1 1 auto", borderRadius: "0" }}>
        <CamFigure style={{ top: "auto", height: "76%" }} viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice" />
        {props.video && <video ref={props.videoRef} autoPlay muted playsInline style={LIVE_VIDEO} />}

        <div className="over row between" style={{ top: "12px", left: "16px", right: "16px" }}>
          <Link className="btn btn-icon st-glass" href={props.prepHref} aria-label="Leave the studio, back to prep">
            <CloseIcon />
          </Link>
          <div
            className="row st-glass"
            style={{ "--gap": "8px", minHeight: "44px", padding: "0 16px", borderRadius: "999px" }}
            role="group"
            aria-label={`Recording, target ${spokenDuration(targetSeconds * 1000)}`}
          >
            <span className="tally"></span>
            <span className="timecode st-rec">REC</span>
            <span className="timecode digits" role="timer" aria-label={clock}><ClockDigits ms={elapsedSeconds * 1000} /></span>
            <span className="timecode faint">{`/ ${formatDuration(targetSeconds * 1000)}`}</span>
          </div>
          {/* Opens the teleprompter settings once the owner approves them (StudioSettings). */}
          <button className="btn btn-icon st-glass" type="button" aria-label="Teleprompter settings">
            <SettingsIcon />
          </button>
        </div>

        <Meter
          className="over"
          value={shareOf(elapsedSeconds, targetSeconds)}
          style={{ top: "68px", left: "16px", right: "16px", height: "4px", borderRadius: "2px", background: "rgb(255 255 255 / .24)" }}
          fillStyle={{ borderRadius: "2px", background: "#FFFFFF" }}
          label={`Length against ${targetSeconds} seconds`}
          progress={{ now: Math.min(elapsedSeconds, targetSeconds), max: targetSeconds }}
        />

        <div
          className="over prompter"
          style={{ top: "86px", left: "16px", right: "16px", ...(props.mirrorText ? MIRRORED : null) }}
          aria-label="Teleprompter"
        >
          <PrompterWindow lines={5} lineHeight="1.42em" scrollRef={props.prompterRef}>{props.prompter}</PrompterWindow>
        </div>

        <div className="over stack st-deck" style={{ "--gap": "14px", left: "12px", right: "12px", bottom: "12px", padding: "16px 16px 18px" }}>
          {props.followingVoice && (
            <div className="row" style={{ justifyContent: "center" }}>
              <span className="chip"><MicIcon className="is-s" />Following your voice</span>
            </div>
          )}
          <VoiceWaveform stream={props.stream} style={{ color: "var(--ink-2)" }} />
          <div className="st-controls">
            <button className="btn st-side" type="button" aria-pressed={props.pausedScroll} onClick={props.onTogglePause}>
              <PauseIcon />Pause text
            </button>
            <button className="recbtn is-live" type="button" aria-label="Stop recording" onClick={props.onStop}></button>
            {/* Opens the text size setting once the owner approves the settings (StudioSettings). */}
            <button className="btn st-side" type="button"><span className="st-aa" aria-hidden="true">Aa</span>Text size</button>
          </div>
        </div>
      </main>
      {props.alert}
    </div>
  );
}

/** Record on a large screen (the DeskStudio artboard). */
export function SessionDeskStudio(props: DeskStudioProps) {
  const { elapsedSeconds, targetSeconds } = props;
  const clock = formatDuration(elapsedSeconds * 1000);
  const voice = props.followingVoice;
  const toggleMirrorKey = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    props.onToggleMirror();
  };
  return (
    <div className={classes("s30 is-studio", props.layoutClass)}>
      <div className="st-shell">
        <header className="st-top">
          <Link className="btn btn-quiet btn-sm" href="/today"><ChevronLeftIcon className="is-s" />Today</Link>
          <Rundown steps={SESSION_STEPS} current={1} label="Session steps" />
          <span className="label">{props.takeLabel}</span>
        </header>

        <main className="st-body">
          <section className="cam st-stage" aria-label="Your camera">
            <CamFigure style={{ inset: "auto 0 0 0", height: "70%" }} viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet" />
            {props.video && <video ref={props.videoRef} autoPlay muted playsInline style={LIVE_VIDEO} />}
            <div
              className="over prompter st-prompter"
              style={{
                ...(props.fontSize !== DESK_TEXT_SIZE.initial ? { fontSize: `${props.fontSize}px` } : null),
                ...(props.mirrorText ? MIRRORED : null),
              }}
            >
              <PrompterWindow lines={3} lineHeight="1.4em" scrollRef={props.prompterRef}>{props.prompter}</PrompterWindow>
            </div>
            <div className="over row st-live">
              <span className="chip chip-over" style={{ minHeight: "34px", padding: "0 14px" }}>
                <span className="tally"></span><span style={{ color: "var(--rec-text)" }}>REC</span>
              </span>
              <VoiceWaveform stream={props.stream} />
              {voice && (
                <span className="chip chip-over" style={{ minHeight: "34px", padding: "0 14px" }}>
                  <MicIcon className="is-s" />Following your voice
                </span>
              )}
            </div>
          </section>

          <aside className="st-rail" aria-label="Recording controls">
            <div className="stack" style={{ "--gap": "16px" }}>
              <p className="row is-base" style={{ "--gap": "12px" }}>
                <span className="num st-clock digits" role="timer" aria-label={clock}><ClockDigits ms={elapsedSeconds * 1000} /></span>
                <span className="timecode faint st-target">{`/ ${formatDuration(targetSeconds * 1000)}`}</span>
              </p>
              <Meter value={shareOf(elapsedSeconds, targetSeconds)} label={`${elapsedSeconds} of ${targetSeconds} seconds`} />
            </div>

            <button className="recbtn is-live st-stop" type="button" aria-label="Stop recording" onClick={props.onStop}></button>

            <div className="st-sets">
              <div className="st-set is-stack">
                <span>Scroll with</span>
                <span className="seg" role="group" aria-label="Scroll with">
                  <button type="button" className={voice ? "is-on" : undefined} aria-pressed={voice} onClick={() => props.onScrollMode("voice")}>Voice</button>
                  <button type="button" className={voice ? undefined : "is-on"} aria-pressed={!voice} onClick={() => props.onScrollMode("time")}>Time</button>
                </span>
              </div>
              <div className="st-set">
                <span>Text size</span>
                <span className="st-step">
                  <button className="btn btn-line btn-icon" type="button" aria-label="Smaller text" onClick={() => props.onFontStep(-1)}>−</button>
                  {props.fontSize}
                  <button className="btn btn-line btn-icon" type="button" aria-label="Larger text" onClick={() => props.onFontStep(1)}>+</button>
                </span>
              </div>
              <div className="st-set" style={{ paddingRight: "16px" }}>
                <span>Mirror text</span>
                <span
                  className={props.mirrorText ? "switch is-on" : "switch"}
                  role="switch"
                  aria-checked={props.mirrorText}
                  aria-label="Mirror text"
                  tabIndex={0}
                  onClick={props.onToggleMirror}
                  onKeyDown={toggleMirrorKey}
                ></span>
              </div>
              <div className="st-set">
                <span>Pause text</span>
                <button className="btn btn-line btn-icon" type="button" aria-label="Pause text" aria-pressed={props.pausedScroll} onClick={props.onTogglePause}>
                  <PauseIcon />
                </button>
              </div>
            </div>
          </aside>
        </main>
      </div>
      {props.alert}
    </div>
  );
}
