import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SessionDeskReview, SessionReview, saveProblem, type ReviewProps, type SaveProblem } from "./session-review";

vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return { default: (props: { href: string }) => createElement("a", props) };
});

// The test runner compiles JSX with React's classic runtime, which reads a global React; the app's
// bundler compiles it with the automatic runtime.
Object.assign(globalThis, { React });

const review = (problem: SaveProblem | null): ReviewProps => ({
  takeLabel: "Day 9, take 1",
  mediaUrl: "blob:take",
  video: true,
  durationMs: 88_000,
  targetSeconds: 90,
  saving: false,
  savingPercent: 0,
  problem,
  takesHref: "/journeys/j1/takes",
  onSave: () => undefined,
  onRetake: () => undefined,
  alert: null,
});
const phone = (problem: SaveProblem | null) => renderToStaticMarkup(React.createElement(SessionReview, review(problem)));
const desk = (problem: SaveProblem | null) => renderToStaticMarkup(React.createElement(SessionDeskReview, review(problem)));

const SEE_TAKES = '<a class="link" href="/journeys/j1/takes" target="_blank" rel="noopener" style="white-space:nowrap">See takes</a>';
const SEE_PRO = '<a class="link" href="/pro" target="_blank" rel="noopener" style="white-space:nowrap">See Pro</a>';

describe("saveProblem", () => {
  it("draws no tile without an error, or for an error no board draws", () => {
    expect(saveProblem(null, false)).toBeNull();
    expect(saveProblem("script_error", true)).toBeNull();
    expect(saveProblem("camera_unavailable", false)).toBeNull();
  });

  it("draws a failed save on either plan", () => {
    for (const code of ["recording_prepare_error", "recording_save_error", "upload_failed"]) {
      expect(saveProblem(code, false)).toBe("failed");
      expect(saveProblem(code, true)).toBe("failed");
    }
  });

  it("draws a full storage with the tile of the member's plan", () => {
    expect(saveProblem("quota_exceeded", false)).toBe("full");
    expect(saveProblem("quota_exceeded", true)).toBe("full-pro");
  });
});

describe("the storage tile", () => {
  it.each([["phone", phone], ["large screen", desk]] as const)("offers the journey's takes on Pro, in a new tab (%s)", (_, render) => {
    const markup = render("full-pro");
    expect(markup).toContain("Your storage is full.</p>");
    expect(markup).toContain(`<p class="small muted">Delete older takes to save this one. ${SEE_TAKES}</p>`);
    expect(markup).not.toContain("See Pro");
    expect(markup).not.toContain("go Pro");
    expect(markup).not.toContain('aria-label="Length of the take"');
    expect(markup).toContain(">Save this take");
  });

  it.each([["phone", phone], ["large screen", desk]] as const)("keeps Free's line and See Pro (%s)", (_, render) => {
    const markup = render("full");
    expect(markup).toContain("Your storage is full.</p>");
    expect(markup).toContain(`<p class="small muted">Delete older takes or go Pro for 50 GB. ${SEE_PRO}</p>`);
    expect(markup).not.toContain("See takes");
  });

  it("is not drawn without a full storage", () => {
    for (const markup of [phone(null), desk(null), phone("failed")]) {
      expect(markup).not.toContain("Your storage is full.");
      expect(markup).not.toContain("See takes");
    }
  });
});
