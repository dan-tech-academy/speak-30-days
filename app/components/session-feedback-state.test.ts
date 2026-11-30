import { describe, expect, it } from "vitest";
import {
  FEEDBACK_WRITING_CAP, afterFeedbackCheck, afterFeedbackRequest, feedbackWritingPercent,
} from "./session-feedback-state";

describe("feedbackWritingPercent", () => {
  it("fills over 40 seconds, as the boards draw 30% at 00:12", () => {
    expect(feedbackWritingPercent(0)).toBe(0);
    expect(feedbackWritingPercent(12)).toBe(30);
    expect(feedbackWritingPercent(20)).toBe(50);
  });

  it("counts whole seconds of the clock", () => {
    expect(feedbackWritingPercent(12.9)).toBe(30);
  });

  it("waits at 92% until the analysis is in", () => {
    expect(feedbackWritingPercent(37)).toBe(FEEDBACK_WRITING_CAP);
    expect(feedbackWritingPercent(40)).toBe(FEEDBACK_WRITING_CAP);
    expect(feedbackWritingPercent(600)).toBe(FEEDBACK_WRITING_CAP);
  });

  it("draws an empty track for a clock that has not started or went backwards", () => {
    expect(feedbackWritingPercent(-3)).toBe(0);
    expect(feedbackWritingPercent(Number.NaN)).toBe(0);
  });
});

describe("afterFeedbackRequest", () => {
  it("redraws the page once the analysis is in", () => {
    expect(afterFeedbackRequest(200, { status: "ready", metrics: {}, feedback: {} })).toBe("ready");
  });

  it("shows the failure when the analysis ended without a result", () => {
    expect(afterFeedbackRequest(200, { status: "failed", error: "transcribe_failed" })).toBe("failed");
    expect(afterFeedbackRequest(200, { status: "failed", error: "no_speech" })).toBe("failed");
  });

  it("follows an analysis another request is already writing", () => {
    expect(afterFeedbackRequest(409, { error: "feedback_in_progress" })).toBe("follow");
  });

  it("shows the failure when the service refuses or breaks", () => {
    expect(afterFeedbackRequest(503, { error: "ai_unavailable" })).toBe("failed");
    expect(afterFeedbackRequest(429, { error: "ai_rate_limited" })).toBe("failed");
    expect(afterFeedbackRequest(409, { error: "recording_not_ready" })).toBe("failed");
    expect(afterFeedbackRequest(500, null)).toBe("failed");
  });

  it("lets the page decide when Free's analysis is used elsewhere or the take is gone", () => {
    expect(afterFeedbackRequest(402, { error: "pro_required" })).toBe("redirect");
    expect(afterFeedbackRequest(404, { error: "recording_not_found" })).toBe("redirect");
  });
});

describe("afterFeedbackCheck", () => {
  it("reports an analysis that is in", () => {
    expect(afterFeedbackCheck(200, { status: "ready" })).toEqual({ kind: "ready" });
  });

  it("reports one still written, with when the server began it", () => {
    expect(afterFeedbackCheck(200, { status: "processing", updated_at: 1_795_958_768_000 }))
      .toEqual({ kind: "running", startedAt: 1_795_958_768_000 });
    expect(afterFeedbackCheck(200, { status: "processing" })).toEqual({ kind: "running", startedAt: null });
  });

  it("reports one that failed or was never started", () => {
    expect(afterFeedbackCheck(200, { status: "failed", error: "feedback_interrupted" })).toEqual({ kind: "stopped" });
    expect(afterFeedbackCheck(200, { status: null })).toEqual({ kind: "stopped" });
  });

  it("reports a take that is gone, and ignores answers it cannot use", () => {
    expect(afterFeedbackCheck(404, { error: "recording_not_found" })).toEqual({ kind: "gone" });
    expect(afterFeedbackCheck(500, null)).toEqual({ kind: "unknown" });
    expect(afterFeedbackCheck(401, { error: "unauthorized" })).toEqual({ kind: "unknown" });
  });
});
