import { describe, expect, it, vi } from "vitest";
import { failedDeviceProblem } from "./recorder";

// The recorder's screens import the router's modules, which only the app's bundler provides.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }), usePathname: () => "/" }));
vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return { default: (props: { href: string }) => createElement("a", props) };
});

const failure = (name: string) => new DOMException("", name);
/** A browser that lists devices of these kinds, as `enumerateDevices` does. */
const listing = (...kinds: string[]) => () => Promise.resolve(kinds.map((kind) => ({ kind })));

describe("failedDeviceProblem", () => {
  it("shows the blocked board when the browser refuses", async () => {
    await expect(failedDeviceProblem(failure("NotAllowedError"), true, listing("videoinput", "audioinput"))).resolves.toEqual({ reason: "blocked" });
    await expect(failedDeviceProblem(failure("NotAllowedError"), false, listing("audioinput"))).resolves.toEqual({ reason: "blocked" });
  });

  it("tells a missing microphone from a missing camera by the devices the browser lists", async () => {
    await expect(failedDeviceProblem(failure("NotFoundError"), true, listing("videoinput"))).resolves.toEqual({ reason: "missing", device: "microphone" });
    await expect(failedDeviceProblem(failure("NotFoundError"), true, listing("audioinput"))).resolves.toEqual({ reason: "missing", device: "camera" });
    await expect(failedDeviceProblem(failure("NotFoundError"), false, listing("videoinput"))).resolves.toEqual({ reason: "missing", device: "microphone" });
  });

  it("names the device another app holds", async () => {
    await expect(failedDeviceProblem(failure("NotReadableError"), true, listing("videoinput", "audioinput"))).resolves.toEqual({ reason: "busy", device: "camera" });
    await expect(failedDeviceProblem(failure("NotReadableError"), false, listing("audioinput"))).resolves.toEqual({ reason: "busy", device: "microphone" });
  });

  it("decides by the error alone when the browser cannot list its devices", async () => {
    const refusing = () => Promise.reject(new DOMException("", "NotAllowedError"));
    await expect(failedDeviceProblem(failure("NotFoundError"), true, refusing)).resolves.toEqual({ reason: "missing", device: "camera" });
    const unsupported = () => {
      throw new TypeError("enumerateDevices is not a function");
    };
    await expect(failedDeviceProblem(failure("NotFoundError"), false, unsupported)).resolves.toEqual({ reason: "missing", device: "microphone" });
  });

  it("leaves any other failure to the line for screen readers", async () => {
    await expect(failedDeviceProblem(new TypeError("bad constraints"), true, listing("videoinput", "audioinput"))).resolves.toBeNull();
    await expect(failedDeviceProblem(failure("InvalidStateError"), true, listing())).resolves.toBeNull();
  });
});
