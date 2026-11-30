import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SessionAlert, sessionErrorMessage } from "./session-parts";

// The test runner compiles JSX with React's classic runtime, which reads a global React; the app's
// bundler compiles it with the automatic runtime.
Object.assign(globalThis, { React });

describe("the line for screen readers", () => {
  it("says what the Pro storage tile says to a Pro member, without offering Pro", () => {
    expect(sessionErrorMessage("quota_exceeded", true)).toBe("Your storage is full. Delete older takes to save this one.");
    expect(sessionErrorMessage("quota_exceeded", true)).not.toMatch(/\bPro\b/);
  });

  it("keeps Free's line for a full storage", () => {
    expect(sessionErrorMessage("quota_exceeded")).toBe("Storage is full. Delete older takes or upgrade to Pro.");
    expect(sessionErrorMessage("quota_exceeded", false)).toBe("Storage is full. Delete older takes or upgrade to Pro.");
  });

  it("keeps the lines of the errors no board draws, on either plan", () => {
    const unavailable = "Couldn't open your microphone or camera. Close other apps using them and reload.";
    expect(sessionErrorMessage("camera_unavailable")).toBe(unavailable);
    expect(sessionErrorMessage("camera_unavailable", true)).toBe(unavailable);
    expect(sessionErrorMessage("recording_unsupported", true)).toBe("This browser can't record. Try the latest Chrome, Edge or Safari.");
  });

  it("announces the Pro member's line, and nothing without an error", () => {
    expect(renderToStaticMarkup(React.createElement(SessionAlert, { code: "quota_exceeded", pro: true })))
      .toBe('<p class="sr-only" role="alert">Your storage is full. Delete older takes to save this one.</p>');
    expect(renderToStaticMarkup(React.createElement(SessionAlert, { code: null, pro: true }))).toBe("");
  });
});
