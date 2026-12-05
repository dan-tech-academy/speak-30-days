"use client";

import Link from "./ui/link";
import { useState, type CSSProperties, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { formatDuration } from "@/lib/format";
import { shareOf, spokenDuration } from "@/lib/session-format";
import { CameraOffIcon, ChevronLeftIcon, CloseIcon, MicIcon, PauseIcon, SettingsIcon } from "./ui/icons";
import { Dialog } from "./ui/dialog";
import { Meter } from "./ui/meter";
import { Rundown, SESSION_STEPS } from "./ui/rundown";
import { deviceWords, type DeviceProblem } from "./media-device-error";
import { CamFigure, ClockDigits } from "./session-parts";
import { DESK_TEXT_SIZE, PHONE_TEXT_SIZE, speedLabel, type ScrollMode } from "./teleprompter-settings";
import { VoiceWaveform } from "./voice-waveform";

/** The teleprompter's settings as both layouts show them, and what each control changes. */
export type TeleprompterControls = {
  scrollMode: ScrollMode;
  onScrollMode: (mode: ScrollMode) => void;
  /** "140 wpm". */
  wordsPerMinute: number;
  /** -1 for slower, 1 for faster. */
  onSpeedStep: (direction: -1 | 1) => void;
  /** The layout's text size in pixels. */
  fontSize: number;
  /** -1 for smaller text, 1 for larger. */
  onFontStep: (direction: -1 | 1) => void;
  mirrorText: boolean;
  onToggleMirror: () => void;
  pausedScroll: boolean;
  onTogglePause: () => void;
};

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
  stream: MediaStream | null;
  onStop: () => void;
  /** The take is being recorded (not while the camera opens or counts): the REC dot is live. */
  recording?: boolean;
  /** Stop was pressed and the recorder is handing over the take: the stop square turns back into the dot. */
  stopping?: boolean;
  /** The count before a take starts (3, 2, 1), drawn large on the camera; null once recording. */
  countdown?: number | null;
  /** The screen-reader-only error line. */
  alert: ReactNode;
  controls: TeleprompterControls;
};

export type PhoneStudioProps = StudioProps & {
  /** The settings sheet (StudioSettings) is open. */
  settingsOpen: boolean;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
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
 * three on a large screen) and one space between paragraphs, so a break never hides the line after the one
 * being read. It sits inside the prompter's padding, so a scrolled line is cut at the text's edge and never
 * runs into the padding. The recorder scrolls this block.
 */
function PrompterWindow({ lines, lineHeight, scrollRef, children }: {
  lines: number;
  /** The prompter's line height, in em so it follows the text size. */
  lineHeight: string;
  scrollRef?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <div ref={scrollRef} className="m-fade-edge" style={{ position: "relative", maxHeight: `calc(${lines} * ${lineHeight} + var(--paragraph-gap))`, overflow: "hidden" }}>
      {children}
    </div>
  );
}

/** The text size as a style, only when it differs from the size the layout's rules already set. */
function fontSizeStyle(size: number, initial: number): CSSProperties | null {
  return size !== initial ? { fontSize: `${size}px` } : null;
}

/** An − and + pair around a value ("140 wpm", "30"), as the settings draw it. */
function Stepper({ value, less, more, onStep }: { value: string; less: string; more: string; onStep: (direction: -1 | 1) => void }) {
  return (
    <span className="st-step">
      <button className="btn btn-line btn-icon" type="button" aria-label={less} onClick={() => onStep(-1)}>−</button>
      <span className="ss-value"><span key={value} className="m-roll">{value}</span></span>
      <button className="btn btn-line btn-icon" type="button" aria-label={more} onClick={() => onStep(1)}>+</button>
    </span>
  );
}

/**
 * The five teleprompter settings: in the StudioSettings sheet on a phone, and in the settings column
 * of DeskStudio. The board's "Scroll with" options are spans; here they are buttons inside the drawn
 * `span.seg`, and the drawn switch answers to a click, Space and Enter.
 */
function TeleprompterSets({ controls }: { controls: TeleprompterControls }) {
  const voice = controls.scrollMode === "voice";
  const toggleMirrorKey = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    controls.onToggleMirror();
  };
  return (
    <div className="st-sets">
      <div className="st-set is-stack">
        <span>Scroll with</span>
        <span className={`seg is-slide is-2 ${voice ? "at-0" : "at-1"}`} role="group" aria-label="Scroll with">
          <span className="seg-thumb" aria-hidden="true"></span>
          <button type="button" className={voice ? "is-on" : undefined} aria-pressed={voice} onClick={() => controls.onScrollMode("voice")}>Voice</button>
          <button type="button" className={voice ? undefined : "is-on"} aria-pressed={!voice} onClick={() => controls.onScrollMode("time")}>Time</button>
        </span>
      </div>
      <div className="st-set">
        <span>Scroll speed</span>
        <Stepper value={speedLabel(controls.wordsPerMinute)} less="Slower" more="Faster" onStep={controls.onSpeedStep} />
      </div>
      <div className="st-set">
        <span>Text size</span>
        <Stepper value={String(controls.fontSize)} less="Smaller text" more="Larger text" onStep={controls.onFontStep} />
      </div>
      <div className="st-set" style={{ paddingRight: "16px" }}>
        <span>Mirror text</span>
        <span
          className={controls.mirrorText ? "switch is-on" : "switch"}
          role="switch"
          aria-checked={controls.mirrorText}
          aria-label="Mirror text"
          tabIndex={0}
          onClick={controls.onToggleMirror}
          onKeyDown={toggleMirrorKey}
        ></span>
      </div>
      <div className="st-set">
        <span>Pause text</span>
        <button className="btn btn-line btn-icon" type="button" aria-label="Pause text" aria-pressed={controls.pausedScroll} onClick={controls.onTogglePause}>
          <PauseIcon />
        </button>
      </div>
    </div>
  );
}

/** Record on a phone (the Studio artboard), with its settings sheet (StudioSettings). */
export function SessionStudio(props: PhoneStudioProps) {
  const { elapsedSeconds, targetSeconds, controls } = props;
  const clock = formatDuration(elapsedSeconds * 1000);
  // At the take's length the bar glows once and the target time lights up.
  const reached = targetSeconds > 0 && elapsedSeconds >= targetSeconds;
  return (
    // The artboard is one 844px frame tall; in the app the studio is one window tall.
    <div className={classes("s30 phone is-studio", props.layoutClass)} style={{ height: "100dvh" }}>
      <main className="cam" style={{ flex: "1 1 auto", borderRadius: "0" }}>
        <CamFigure style={{ top: "auto", height: "76%" }} viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice" />
        {props.video && <video ref={props.videoRef} className="m-show" autoPlay muted playsInline style={LIVE_VIDEO} />}
        {props.countdown ? <div key={props.countdown} className="over m-countdown" role="timer" aria-live="assertive">{props.countdown}</div> : null}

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
            <span className={props.recording && !props.stopping ? "tally is-live" : "tally"}></span>
            <span className="timecode st-rec">REC</span>
            <span className="timecode digits" role="timer" aria-label={clock}><ClockDigits ms={elapsedSeconds * 1000} /></span>
            <span className={reached ? "timecode faint is-reached" : "timecode faint"}>{`/ ${formatDuration(targetSeconds * 1000)}`}</span>
          </div>
          <button
            className="btn btn-icon st-glass"
            type="button"
            aria-label="Teleprompter settings"
            aria-haspopup="dialog"
            aria-expanded={props.settingsOpen}
            onClick={props.onOpenSettings}
          >
            <SettingsIcon />
          </button>
        </div>

        <Meter
          className={reached ? "over is-full" : "over"}
          value={shareOf(elapsedSeconds, targetSeconds)}
          style={{ top: "68px", left: "16px", right: "16px", height: "4px", borderRadius: "2px", background: "rgb(255 255 255 / .24)" }}
          fillStyle={{ borderRadius: "2px", background: "#FFFFFF" }}
          label={`Length against ${targetSeconds} seconds`}
          progress={{ now: Math.min(elapsedSeconds, targetSeconds), max: targetSeconds }}
        />

        <div
          className="over prompter"
          style={{
            top: "86px",
            left: "16px",
            right: "16px",
            ...fontSizeStyle(controls.fontSize, PHONE_TEXT_SIZE.initial),
            ...(controls.mirrorText ? MIRRORED : null),
          }}
          aria-label="Teleprompter"
        >
          <PrompterWindow lines={5} lineHeight="1.42em" scrollRef={props.prompterRef}>{props.prompter}</PrompterWindow>
        </div>

        <div className="over stack st-deck" style={{ "--gap": "14px", left: "12px", right: "12px", bottom: "12px", padding: "16px 16px 18px" }}>
          {controls.scrollMode === "voice" && (
            <div className="row" style={{ justifyContent: "center" }}>
              <span className="chip"><MicIcon className="is-s" />Following your voice</span>
            </div>
          )}
          <VoiceWaveform stream={props.stream} style={{ color: "var(--ink-2)" }} />
          <div className="st-controls">
            <button className="btn st-side" type="button" aria-pressed={controls.pausedScroll} onClick={controls.onTogglePause}>
              <PauseIcon />Pause text
            </button>
            <button className={props.stopping ? "recbtn" : "recbtn is-live"} type="button" aria-label="Stop recording" aria-busy={props.stopping || undefined} onClick={props.onStop}></button>
            {/* The sheet holds the text size, so this opens it. */}
            <button className="btn st-side" type="button" aria-haspopup="dialog" onClick={props.onOpenSettings}>
              <span className="st-aa" aria-hidden="true">Aa</span>Text size
            </button>
          </div>
        </div>
      </main>
      {props.settingsOpen && (
        <Dialog onClose={props.onCloseSettings} label="Teleprompter settings">
          <TeleprompterSets controls={controls} />
          <button className="btn btn-line btn-lg btn-block" type="button" onClick={props.onCloseSettings}>Done</button>
        </Dialog>
      )}
      {props.alert}
    </div>
  );
}

/** Record on a large screen (the DeskStudio artboard), with the settings in its column. */
export function SessionDeskStudio(props: StudioProps) {
  const { elapsedSeconds, targetSeconds, controls } = props;
  const clock = formatDuration(elapsedSeconds * 1000);
  const reached = targetSeconds > 0 && elapsedSeconds >= targetSeconds;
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
            {props.video && <video ref={props.videoRef} className="m-show" autoPlay muted playsInline style={LIVE_VIDEO} />}
        {props.countdown ? <div key={props.countdown} className="over m-countdown" role="timer" aria-live="assertive">{props.countdown}</div> : null}
            <div
              className="over prompter st-prompter"
              style={{
                ...fontSizeStyle(controls.fontSize, DESK_TEXT_SIZE.initial),
                ...(controls.mirrorText ? MIRRORED : null),
              }}
            >
              <PrompterWindow lines={3} lineHeight="1.4em" scrollRef={props.prompterRef}>{props.prompter}</PrompterWindow>
            </div>
            <div className="over row st-live">
              <span className="chip chip-over" style={{ minHeight: "34px", padding: "0 14px" }}>
                <span className={props.recording && !props.stopping ? "tally is-live" : "tally"}></span><span style={{ color: "var(--rec-text)" }}>REC</span>
              </span>
              <VoiceWaveform stream={props.stream} />
              {controls.scrollMode === "voice" && (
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
                <span className={reached ? "timecode faint st-target is-reached" : "timecode faint st-target"}>{`/ ${formatDuration(targetSeconds * 1000)}`}</span>
              </p>
              <Meter className={reached ? "is-full" : undefined} value={shareOf(elapsedSeconds, targetSeconds)} label={`${elapsedSeconds} of ${targetSeconds} seconds`} />
            </div>

            <button className={props.stopping ? "recbtn st-stop" : "recbtn is-live st-stop"} type="button" aria-label="Stop recording" aria-busy={props.stopping || undefined} onClick={props.onStop}></button>

            <TeleprompterSets controls={controls} />
          </aside>
        </main>
      </div>
      {props.alert}
    </div>
  );
}

/**
 * The studio when the browser gives no camera or microphone: StudioBlocked when it refused them,
 * StudioNoDevice when one is missing or in use (and their large-screen twins).
 */
export type DeviceBoardProps = {
  layoutClass?: string;
  prepHref: string;
  takeLabel: string;
  problem: DeviceProblem;
  /** Asks the browser for the camera and the microphone again. */
  onRetry: () => void;
};

/** A device board's title and line, and the ids the phone's board and the large screen's give them. */
type DeviceBoardText = { title: string; line: string; phoneIds: readonly [string, string]; deskIds: readonly [string, string] };

/** The words and the ids of StudioBlocked or StudioNoDevice for a device problem. */

function deviceBoard(problem: DeviceProblem): DeviceBoardText {
  if (problem.reason === "blocked") return { ...deviceWords(problem), phoneIds: ["sb-title", "sb-note"], deskIds: ["dsb-title", "dsb-line"] };
  return { ...deviceWords(problem), phoneIds: ["sn-title", "sn-note"], deskIds: ["dsn-title", "dsn-line"] };
}

/**
 * "Try again" waits for the browser's answer: it shows busy from the tap until the answer replaces the
 * board, either with the studio or with a new problem.
 */
function useDeviceRetry(problem: DeviceProblem, onRetry: () => void): { busy: boolean; retry: () => void } {
  const [askedFor, setAskedFor] = useState<DeviceProblem | null>(null);
  return { busy: askedFor === problem, retry: () => { setAskedFor(problem); onRetry(); } };
}

/** The studio on a phone without a camera or microphone (StudioBlocked, StudioNoDevice). */
export function SessionStudioDeviceProblem(props: DeviceBoardProps) {
  const { title, line, phoneIds: [titleId, lineId] } = deviceBoard(props.problem);
  const { busy, retry } = useDeviceRetry(props.problem, props.onRetry);
  return (
    // The artboard is one 844px frame tall; in the app the studio is one window tall.
    <div className={classes("s30 phone is-studio", props.layoutClass)} style={{ height: "100dvh" }}>
      <main className="cam" style={{ flex: "1 1 auto", borderRadius: "0" }}>
        <CameraOffIcon className="over sb-off" />

        <div className="over row between" style={{ top: "12px", left: "16px", right: "16px" }}>
          <Link className="btn btn-icon st-glass" href={props.prepHref} aria-label="Leave the studio, back to prep">
            <CloseIcon />
          </Link>
        </div>

        <section
          className="over stack st-deck"
          style={{ "--gap": "20px", left: "12px", right: "12px", bottom: "12px", padding: "24px 20px 20px" }}
          role="alert"
          aria-labelledby={titleId}
          aria-describedby={lineId}
        >
          <div className="stack" style={{ "--gap": "8px" }}>
            <h1 id={titleId} className="display d-s">{title}</h1>
            <p id={lineId} className="muted">{line}</p>
          </div>
          <button className="btn btn-air btn-lg btn-block" type="button" aria-busy={busy || undefined} onClick={retry}>Try again</button>
        </section>
      </main>
    </div>
  );
}

/** The studio on a large screen without a camera or microphone (DeskStudioBlocked, DeskStudioNoDevice). */
export function SessionDeskStudioDeviceProblem(props: DeviceBoardProps) {
  const { title, line, deskIds: [titleId, lineId] } = deviceBoard(props.problem);
  const { busy, retry } = useDeviceRetry(props.problem, props.onRetry);
  return (
    <div className={classes("s30 is-studio", props.layoutClass)}>
      <div className="st-shell">
        <header className="st-top">
          <Link className="btn btn-quiet btn-sm" href="/today"><ChevronLeftIcon className="is-s" />Today</Link>
          <Rundown steps={SESSION_STEPS} current={1} label="Session steps" />
          <span className="label">{props.takeLabel}</span>
        </header>

        <main className="dsb-body">
          <section className="cam dsb-stage" aria-label="Your camera">
            <CameraOffIcon className="dsb-off" />
            <div className="dsb-note" role="alert" aria-labelledby={titleId} aria-describedby={lineId}>
              <div className="stack" style={{ "--gap": "8px" }}>
                <h1 id={titleId} className="display d-m">{title}</h1>
                <p id={lineId} className="muted">{line}</p>
              </div>
              <button className="btn btn-air btn-lg btn-block" type="button" aria-busy={busy || undefined} onClick={retry}>Try again</button>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
