/**
 * Why the browser gave no camera or microphone, as the boards draw it: refused (OnbCheckBlocked,
 * StudioBlocked), or missing or in use (OnbCheckNoDevice, StudioNoDevice, approved 2026-11-30).
 */
export type DeviceProblem =
  | { reason: "blocked" }
  | { reason: "missing" | "busy"; device: "camera" | "microphone" };

/** Errors of a camera or microphone request that mean the person or the browser refused it. */
const REFUSED = new Set(["NotAllowedError", "SecurityError", "PermissionDeniedError"]);
/** No device of the kind asked for. */
const MISSING = new Set(["NotFoundError", "DevicesNotFoundError", "OverconstrainedError", "ConstraintNotSatisfiedError"]);
/** The device exists but cannot start, most often because another app holds it. */
const BUSY = new Set(["NotReadableError", "TrackStartError", "AbortError"]);

/**
 * The problem a failed `getUserMedia` call shows, or null for any other failure. `video` says whether the
 * take asked for the camera; `inputs` are the kinds the browser lists (`enumerateDevices`), which tell a
 * missing camera from a missing microphone on a video take. An audio-only take asks for the microphone
 * alone, so its problem is always the microphone's.
 */
export function deviceProblem(cause: unknown, video: boolean, inputs: readonly string[] = []): DeviceProblem | null {
  const name = cause !== null && typeof cause === "object" ? (cause as { name?: unknown }).name : undefined;
  if (typeof name !== "string") return null;
  if (REFUSED.has(name)) return { reason: "blocked" };
  const reason = MISSING.has(name) ? "missing" : BUSY.has(name) ? "busy" : null;
  if (!reason) return null;
  const microphone = !video || (reason === "missing" && inputs.includes("videoinput") && !inputs.includes("audioinput"));
  return { reason, device: microphone ? "microphone" : "camera" };
}

/** The title and the line of the no-device boards, by device and reason. */
export const NO_DEVICE_WORDS = {
  camera: {
    missing: { title: "No camera found.", line: "Connect one, then try again." },
    busy: { title: "Your camera is in use.", line: "Close the other app, then try again." },
  },
  microphone: {
    missing: { title: "No microphone found.", line: "Connect one, then try again." },
    busy: { title: "Your microphone is in use.", line: "Close the other app, then try again." },
  },
} as const;
