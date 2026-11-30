import { describe, expect, it } from "vitest";
import { deviceProblem, NO_DEVICE_WORDS } from "./media-device-error";

const error = (name: string) => Object.assign(new Error(name), { name });

describe("deviceProblem", () => {
  it("names a refusal as blocked, whatever the device", () => {
    for (const name of ["NotAllowedError", "SecurityError", "PermissionDeniedError"]) {
      expect(deviceProblem(error(name), true)).toEqual({ reason: "blocked" });
      expect(deviceProblem(error(name), false)).toEqual({ reason: "blocked" });
    }
  });

  it("names a missing camera on a video take, unless only the microphone is missing", () => {
    expect(deviceProblem(error("NotFoundError"), true, ["audioinput"])).toEqual({ reason: "missing", device: "camera" });
    expect(deviceProblem(error("NotFoundError"), true, [])).toEqual({ reason: "missing", device: "camera" });
    expect(deviceProblem(error("OverconstrainedError"), true, ["videoinput", "audioinput"])).toEqual({ reason: "missing", device: "camera" });
    expect(deviceProblem(error("NotFoundError"), true, ["videoinput"])).toEqual({ reason: "missing", device: "microphone" });
  });

  it("names the microphone on an audio-only take", () => {
    expect(deviceProblem(error("NotFoundError"), false, ["videoinput"])).toEqual({ reason: "missing", device: "microphone" });
    expect(deviceProblem(error("NotReadableError"), false)).toEqual({ reason: "busy", device: "microphone" });
  });

  it("names a device another app holds as busy", () => {
    for (const name of ["NotReadableError", "TrackStartError", "AbortError"]) {
      expect(deviceProblem(error(name), true, ["videoinput", "audioinput"])).toEqual({ reason: "busy", device: "camera" });
    }
  });

  it("leaves any other failure to the screen", () => {
    expect(deviceProblem(error("TypeError"), true)).toBeNull();
    expect(deviceProblem("no camera", true)).toBeNull();
    expect(deviceProblem(null, true)).toBeNull();
  });

  it("has the boards' words for both devices", () => {
    expect(NO_DEVICE_WORDS.camera.missing.title).toBe("No camera found.");
    expect(NO_DEVICE_WORDS.microphone.busy).toEqual({ title: "Your microphone is in use.", line: "Close the other app, then try again." });
  });
});
