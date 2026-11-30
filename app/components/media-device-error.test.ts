import { describe, expect, it } from "vitest";
import { DEVICE_WORDS, deviceProblem, deviceWords, findDeviceProblem, type MediaAccess } from "./media-device-error";

const error = (name: string) => Object.assign(new Error(name), { name });

describe("deviceProblem", () => {
  it("names a refusal as blocked: the camera with the microphone on a video take, the microphone on an audio-only take", () => {
    for (const name of ["NotAllowedError", "SecurityError", "PermissionDeniedError"]) {
      expect(deviceProblem(error(name), true)).toEqual({ reason: "blocked", device: "camera" });
      expect(deviceProblem(error(name), false)).toEqual({ reason: "blocked", device: "microphone" });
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
    expect(DEVICE_WORDS.camera.missing.title).toBe("No camera found.");
    expect(DEVICE_WORDS.microphone.busy).toEqual({ title: "Your microphone is in use.", line: "Close the other app, then try again." });
  });

  it("words a refusal by the device the take asked for", () => {
    expect(deviceWords({ reason: "blocked", device: "camera" })).toEqual({ title: "Camera and mic are blocked.", line: "Allow them in your browser settings." });
    expect(deviceWords({ reason: "blocked", device: "microphone" })).toEqual({ title: "Microphone is blocked.", line: "Allow it in your browser settings." });
    expect(deviceWords({ reason: "missing", device: "microphone" }).title).toBe("No microphone found.");
  });
});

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

describe("findDeviceProblem", () => {
  it("names a refusal as blocked, without asking again", async () => {
    const { media, asked } = devices(["videoinput", "audioinput"]);
    expect(await findDeviceProblem(error("NotAllowedError"), true, media)).toEqual({ reason: "blocked", device: "camera" });
    expect(asked).toEqual([]);
  });

  it("tells a missing camera from a missing microphone by the devices listed", async () => {
    expect(await findDeviceProblem(error("NotFoundError"), true, devices(["audioinput"]).media)).toEqual({ reason: "missing", device: "camera" });
    expect(await findDeviceProblem(error("NotFoundError"), true, devices(["videoinput"]).media)).toEqual({ reason: "missing", device: "microphone" });
  });

  it("names the camera when the devices cannot be listed, whether the listing fails or throws", async () => {
    expect(await findDeviceProblem(error("NotFoundError"), true, devices(new Error("no list")).media)).toEqual({ reason: "missing", device: "camera" });
    const { media } = devices([]);
    media.enumerateDevices = () => {
      throw new TypeError("enumerateDevices is not a function");
    };
    expect(await findDeviceProblem(error("NotFoundError"), true, media)).toEqual({ reason: "missing", device: "camera" });
  });

  it("names the microphone of an audio-only check without asking again", async () => {
    const { media, asked } = devices(["audioinput"]);
    expect(await findDeviceProblem(error("NotReadableError"), false, media)).toEqual({ reason: "busy", device: "microphone" });
    expect(asked).toEqual([]);
  });

  it("names the camera in use when the microphone alone opens, and lets the microphone go", async () => {
    const { media, asked, stopped } = devices(["videoinput", "audioinput"]);
    expect(await findDeviceProblem(error("NotReadableError"), true, media)).toEqual({ reason: "busy", device: "camera" });
    expect(asked).toEqual([{ audio: true }]);
    expect(stopped()).toBe(1);
  });

  it("names the microphone in use when it does not open alone either", async () => {
    const { media } = devices(["videoinput", "audioinput"], error("NotReadableError"));
    expect(await findDeviceProblem(error("NotReadableError"), true, media)).toEqual({ reason: "busy", device: "microphone" });
  });

  it("keeps the camera when the microphone fails for another reason", async () => {
    const { media } = devices(["videoinput", "audioinput"], new TypeError("gone"));
    expect(await findDeviceProblem(error("TrackStartError"), true, media)).toEqual({ reason: "busy", device: "camera" });
  });

  it("draws no state for any other failure", async () => {
    expect(await findDeviceProblem(new TypeError("no media"), true, devices([]).media)).toBeNull();
    expect(await findDeviceProblem("failed", false, devices([]).media)).toBeNull();
  });
});
