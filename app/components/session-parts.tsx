import type { CSSProperties } from "react";
import { clockCharacters } from "@/lib/session-format";

/**
 * The figure the artboards draw inside a camera frame. In the app it stays under the live camera or
 * the take's video, so a frame shows it until a picture covers it (an audio take, a take still loading).
 */
export function CamFigure({ viewBox, preserveAspectRatio, style }: {
  viewBox: string;
  preserveAspectRatio: string;
  style?: CSSProperties;
}) {
  return (
    <svg className="cam-fig" style={style} viewBox={viewBox} preserveAspectRatio={preserveAspectRatio} aria-hidden="true">
      <ellipse cx="50" cy="38" rx="12.5" ry="15"></ellipse>
      <rect x="45" y="50" width="10" height="13"></rect>
      <path d="M10 100C10 77 27 62 50 62s40 15 40 38z"></path>
    </svg>
  );
}

/** A counting clock ("00:44") with each digit in its own cell (`.digits`), so the time does not jump. */
export function ClockDigits({ ms }: { ms: number }) {
  return (
    <>
      {/* Keyed by place and value, so a digit that changes rolls in afresh while the others stay. */}
      {clockCharacters(ms).map((character, index) => (character === ":" ? ":" : <b key={`${index}${character}`}>{character}</b>))}
    </>
  );
}

const MESSAGES: Record<string, string> = {
  ai_unavailable: "AI is temporarily unavailable. Please try again later.",
  ai_rate_limited: "You've used today's AI allowance. Come back tomorrow.",
  day_not_found: "Practice day not found.",
  script_changed: "This script changed on another device, so it wasn't rewritten. Here's the newer one.",
  script_error: "Couldn't write the script right now. Please retry.",
  // A review or an edit refused because the script changed: the first and last sentences of the Rewrite's line.
  script_newer: "This script changed on another device. Here's the newer one.",
  script_in_progress: "This script is being rewritten. Try again in a moment.",
  script_save_failed: "Couldn't save the script. Please retry.",
  camera_unavailable: "Couldn't open your microphone or camera. Close other apps using them and reload.",
  recording_unsupported: "This browser can't record. Try the latest Chrome, Edge or Safari.",
  quota_exceeded: "Storage is full. Delete older takes or upgrade to Pro.",
  recording_prepare_error: "Couldn't prepare this recording for upload. Please retry.",
  recording_save_error: "Couldn't save the recording. Please retry.",
  upload_failed: "Upload failed — check your connection and press Save again.",
  feedback_source_too_large: "This older video is too large to analyse. New recordings get feedback automatically.",
  no_speech: "Not enough speech was recognised. Check your microphone and record again.",
  transcribe_failed: "Couldn't transcribe this take. Please retry.",
  feedback_interrupted: "The previous analysis was interrupted. Please retry.",
  feedback_in_progress: "Feedback is already being generated.",
  coach_unavailable: "Metrics are ready but the written feedback isn't. Please retry.",
  feedback_request_failed: "Couldn't generate feedback. Please retry.",
  self_rating_failed: "Couldn't save your answers. Please retry.",
};

/** A full storage on Pro, in the words of its tile (ReviewStorageFullPro), which offers no upgrade. */
const STORAGE_FULL_ON_PRO = "Your storage is full. Delete older takes to save this one.";

/**
 * The English message for an error code of the session screens; the code's own family default otherwise.
 * `pro` says the member is on Pro, so a full storage does not offer Pro.
 */
export function sessionErrorMessage(code: string, pro = false): string {
  if (code === "quota_exceeded" && pro) return STORAGE_FULL_ON_PRO;
  return MESSAGES[code]
    ?? (code.startsWith("script") || code === "ai_request_failed" ? MESSAGES.script_error : MESSAGES.feedback_request_failed);
}

/**
 * Announces a session error to assistive technology without drawing anything, for the errors no board
 * draws, so the message is not shown on screen.
 */
export function SessionAlert({ code, pro = false }: { code: string | null; pro?: boolean }) {
  if (!code) return null;
  return <p className="sr-only" role="alert">{sessionErrorMessage(code, pro)}</p>;
}
