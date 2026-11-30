import { deviceProblem, NO_DEVICE_WORDS, type DeviceProblem } from "./media-device-error";

/** The browser's media devices, as far as the device check uses them (`navigator.mediaDevices`). */
export type MediaAccess = {
  enumerateDevices(): Promise<ReadonlyArray<{ kind: string }>>;
  getUserMedia(constraints: MediaStreamConstraints): Promise<{ getTracks(): ReadonlyArray<{ stop(): void }> }>;
};

/** The kinds of device the browser lists ("videoinput", "audioinput"), or none when it cannot list them. */
async function inputKinds(media: MediaAccess): Promise<string[]> {
  try {
    return (await media.enumerateDevices()).map((device) => device.kind);
  } catch {
    return [];
  }
}

/**
 * Why the device check got no camera or microphone, from the error of its failed request: refused (the
 * blocked state), or a device missing or in use (the no-device state). Null for any other failure, whose
 * checks keep waiting. A busy device on a video take may be either one, so the microphone is asked for
 * alone: if it is the one in use, the person is told so rather than to free the camera.
 */
export async function checkProblem(cause: unknown, video: boolean, media: MediaAccess): Promise<DeviceProblem | null> {
  const inputs = await inputKinds(media);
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

/** The title and line of the panel drawn in place of the picture (OnbCheckBlocked, OnbCheckNoDevice). */
export function problemWords(problem: DeviceProblem): { title: string; line: string } {
  if (problem.reason === "blocked") return { title: "Camera and mic are blocked.", line: "Allow them in your browser settings." };
  return NO_DEVICE_WORDS[problem.device][problem.reason];
}
