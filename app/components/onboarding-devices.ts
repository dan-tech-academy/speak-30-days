import { BLOCKED_WORDS, NO_DEVICE_WORDS, type DeviceProblem } from "./media-device-error";

/** The title and line of the panel drawn in place of the picture (OnbCheckBlocked, OnbCheckNoDevice). */
export function problemWords(problem: DeviceProblem): { title: string; line: string } {
  if (problem.reason === "blocked") return { ...BLOCKED_WORDS };
  return NO_DEVICE_WORDS[problem.device][problem.reason];
}
