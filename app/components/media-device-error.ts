/**
 * Why the browser gave no camera or microphone, as the boards draw it: refused (OnbCheckBlocked,
 * StudioBlocked), or missing or in use (OnbCheckNoDevice, StudioNoDevice, approved 2026-11-30).
 * `device` says which one the words name. A refusal names the camera, with the microphone, when the
 * take asked for both, and the microphone alone on an audio-only take (owner, 2026-11-30).
 */
export type DeviceProblem = { reason: "blocked" | "missing" | "busy"; device: "camera" | "microphone" };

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
  if (REFUSED.has(name)) return { reason: "blocked", device: video ? "camera" : "microphone" };
  const reason = MISSING.has(name) ? "missing" : BUSY.has(name) ? "busy" : null;
  if (!reason) return null;
  const microphone = !video || (reason === "missing" && inputs.includes("videoinput") && !inputs.includes("audioinput"));
  return { reason, device: microphone ? "microphone" : "camera" };
}

/** The browser's media devices, as far as finding a failed request's problem uses them (`navigator.mediaDevices`). */
export type MediaAccess = {
  enumerateDevices(): Promise<ReadonlyArray<{ kind: string }>>;
  getUserMedia(constraints: MediaStreamConstraints): Promise<{ getTracks(): ReadonlyArray<{ stop(): void }> }>;
};

/**
 * The problem of a failed camera or microphone request, as the device check and the studio draw it, or
 * null for a failure no board draws. The kinds of device the browser lists tell a missing camera from a
 * missing microphone; a browser that cannot list them lists none, and the error alone decides. A busy
 * device on a video take may be either one, so the microphone is asked for alone: if it is the one in
 * use, the person is told so rather than to free the camera.
 */
export async function findDeviceProblem(cause: unknown, video: boolean, media: MediaAccess): Promise<DeviceProblem | null> {
  let inputs: string[] = [];
  try {
    inputs = (await media.enumerateDevices()).map((device) => device.kind);
  } catch {
    // No list: the error alone decides.
  }
  const problem = deviceProblem(cause, video, inputs);
  if (!video || problem?.reason !== "busy") return problem;
  try {
    const microphone = await media.getUserMedia({ audio: true });
    microphone.getTracks().forEach((track) => track.stop());
    return problem;
  } catch (microphoneCause) {
    return deviceProblem(microphoneCause, false, inputs) ?? problem;
  }
}

/** The title and the line of the blocked and no-device boards, by device and reason. */
export const DEVICE_WORDS = {
  camera: {
    blocked: { title: "Camera and mic are blocked.", line: "Allow them in your browser settings." },
    missing: { title: "No camera found.", line: "Connect one, then try again." },
    busy: { title: "Your camera is in use.", line: "Close the other app, then try again." },
  },
  microphone: {
    blocked: { title: "Microphone is blocked.", line: "Allow it in your browser settings." },
    missing: { title: "No microphone found.", line: "Connect one, then try again." },
    busy: { title: "Your microphone is in use.", line: "Close the other app, then try again." },
  },
} as const;

/** The words of the board a device problem shows. */
export function deviceWords(problem: DeviceProblem): { title: string; line: string } {
  return DEVICE_WORDS[problem.device][problem.reason];
}
