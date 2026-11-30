import { describe, expect, it } from "vitest";
import { NO_DEVICE_WORDS } from "./media-device-error";
import { checkProblem, problemWords, type MediaAccess } from "./onboarding-devices";

const error = (name: string) => Object.assign(new Error(name), { name });

/** Browser devices that list `kinds` and answer a request for the microphone alone with `microphone`. */
function devices(kinds: string[] | Error, microphone: "opens" | Error = "opens") {
  const asked: MediaStreamConstraints[] = [];
  let stopped = 0;
  const media: MediaAccess = {
    enumerateDevices: async () => {
      if (kinds instanceof Error) throw kinds;
      return kinds.map((kind) => ({ kind }));
    },
    getUserMedia: async (constraints) => {
      asked.push(constraints);
      if (microphone instanceof Error) throw microphone;
      return { getTracks: () => [{ stop: () => { stopped += 1; } }] };
    },
  };
  return { media, asked, stopped: () => stopped };
}

describe("checkProblem", () => {
  it("names a refusal as blocked, without asking again", async () => {
    const { media, asked } = devices(["videoinput", "audioinput"]);
    expect(await checkProblem(error("NotAllowedError"), true, media)).toEqual({ reason: "blocked" });
    expect(asked).toEqual([]);
  });

  it("tells a missing camera from a missing microphone by the devices listed", async () => {
    expect(await checkProblem(error("NotFoundError"), true, devices(["audioinput"]).media)).toEqual({ reason: "missing", device: "camera" });
    expect(await checkProblem(error("NotFoundError"), true, devices(["videoinput"]).media)).toEqual({ reason: "missing", device: "microphone" });
  });

  it("names the camera when the devices cannot be listed", async () => {
    expect(await checkProblem(error("NotFoundError"), true, devices(new Error("no list")).media)).toEqual({ reason: "missing", device: "camera" });
  });

  it("names the microphone of an audio-only check without asking again", async () => {
    const { media, asked } = devices(["audioinput"]);
    expect(await checkProblem(error("NotReadableError"), false, media)).toEqual({ reason: "busy", device: "microphone" });
    expect(asked).toEqual([]);
  });

  it("names the camera in use when the microphone alone opens, and lets the microphone go", async () => {
    const { media, asked, stopped } = devices(["videoinput", "audioinput"]);
    expect(await checkProblem(error("NotReadableError"), true, media)).toEqual({ reason: "busy", device: "camera" });
    expect(asked).toEqual([{ audio: true }]);
    expect(stopped()).toBe(1);
  });

  it("names the microphone in use when it does not open alone either", async () => {
    const { media } = devices(["videoinput", "audioinput"], error("NotReadableError"));
    expect(await checkProblem(error("NotReadableError"), true, media)).toEqual({ reason: "busy", device: "microphone" });
  });

  it("keeps the camera when the microphone fails for another reason", async () => {
    const { media } = devices(["videoinput", "audioinput"], new TypeError("gone"));
    expect(await checkProblem(error("TrackStartError"), true, media)).toEqual({ reason: "busy", device: "camera" });
  });

  it("draws no state for any other failure", async () => {
    expect(await checkProblem(new TypeError("no media"), true, devices([]).media)).toBeNull();
    expect(await checkProblem("failed", false, devices([]).media)).toBeNull();
  });
});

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
