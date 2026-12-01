import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { DeviceProblem } from "./media-device-error";
import { SessionDeskStudioDeviceProblem, SessionStudioDeviceProblem } from "./session-studio";

vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return { default: (props: { href: string }) => createElement("a", props), useLinkStatus: () => ({ pending: false }) };
});

const props = (problem: DeviceProblem) => ({ prepHref: "/journeys/j1/day/9/prep", takeLabel: "Day 9, take 1", problem, onRetry: () => undefined });
const phone = (problem: DeviceProblem) => renderToStaticMarkup(React.createElement(SessionStudioDeviceProblem, props(problem)));
const desk = (problem: DeviceProblem) => renderToStaticMarkup(React.createElement(SessionDeskStudioDeviceProblem, props(problem)));

/** The no-device boards' words, by device and reason (StudioNoDevice, DeskStudioNoDevice). */
const NO_DEVICE: [DeviceProblem, string, string][] = [
  [{ reason: "missing", device: "camera" }, "No camera found.", "Connect one, then try again."],
  [{ reason: "busy", device: "camera" }, "Your camera is in use.", "Close the other app, then try again."],
  [{ reason: "missing", device: "microphone" }, "No microphone found.", "Connect one, then try again."],
  [{ reason: "busy", device: "microphone" }, "Your microphone is in use.", "Close the other app, then try again."],
];

describe("the studio without a camera or microphone", () => {
  it("keeps StudioBlocked for a refusal, with its words and ids", () => {
    const markup = phone({ reason: "blocked", device: "camera" });
    expect(markup).toContain('role="alert" aria-labelledby="sb-title" aria-describedby="sb-note"');
    expect(markup).toContain('<h1 id="sb-title" class="display d-s">Camera and mic are blocked.</h1>');
    expect(markup).toContain('<p id="sb-note" class="muted">Allow them in your browser settings.</p>');
    expect(markup).toContain('href="/journeys/j1/day/9/prep"');
    expect(markup).toContain(">Try again</button>");
  });

  it("says the microphone is blocked on an audio-only take, on both boards", () => {
    expect(phone({ reason: "blocked", device: "microphone" })).toContain('<h1 id="sb-title" class="display d-s">Microphone is blocked.</h1>');
    expect(phone({ reason: "blocked", device: "microphone" })).toContain('<p id="sb-note" class="muted">Allow it in your browser settings.</p>');
    expect(desk({ reason: "blocked", device: "microphone" })).toContain('<h1 id="dsb-title" class="display d-m">Microphone is blocked.</h1>');
  });

  it("keeps DeskStudioBlocked for a refusal, with its words and ids", () => {
    const markup = desk({ reason: "blocked", device: "camera" });
    expect(markup).toContain('<div class="dsb-note" role="alert" aria-labelledby="dsb-title" aria-describedby="dsb-line">');
    expect(markup).toContain('<h1 id="dsb-title" class="display d-m">Camera and mic are blocked.</h1>');
    expect(markup).toContain('<p id="dsb-line" class="muted">Allow them in your browser settings.</p>');
    expect(markup).toContain('<span class="label">Day 9, take 1</span>');
  });

  it.each(NO_DEVICE)("shows StudioNoDevice for %o", (problem, title, line) => {
    const markup = phone(problem);
    expect(markup).toContain('role="alert" aria-labelledby="sn-title" aria-describedby="sn-note"');
    expect(markup).toContain(`<h1 id="sn-title" class="display d-s">${title}</h1>`);
    expect(markup).toContain(`<p id="sn-note" class="muted">${line}</p>`);
    expect(markup).toContain(">Try again</button>");
    expect(markup).not.toContain("Camera and mic are blocked.");
  });

  it.each(NO_DEVICE)("shows DeskStudioNoDevice for %o", (problem, title, line) => {
    const markup = desk(problem);
    expect(markup).toContain('<div class="dsb-note" role="alert" aria-labelledby="dsn-title" aria-describedby="dsn-line">');
    expect(markup).toContain(`<h1 id="dsn-title" class="display d-m">${title}</h1>`);
    expect(markup).toContain(`<p id="dsn-line" class="muted">${line}</p>`);
    expect(markup).toContain(">Try again</button>");
  });
});
