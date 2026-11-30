import { describe, expect, it } from "vitest";
import { NO_DEVICE_WORDS } from "./media-device-error";
import { problemWords } from "./onboarding-devices";

describe("problemWords", () => {
  it("keeps the blocked state's words", () => {
    expect(problemWords({ reason: "blocked" })).toEqual({ title: "Camera and mic are blocked.", line: "Allow them in your browser settings." });
  });

  it("uses the no-device boards' words for each device and reason", () => {
    expect(problemWords({ reason: "missing", device: "camera" })).toEqual(NO_DEVICE_WORDS.camera.missing);
    expect(problemWords({ reason: "busy", device: "microphone" }).title).toBe("Your microphone is in use.");
    expect(problemWords({ reason: "missing", device: "microphone" }).title).toBe("No microphone found.");
  });
});
