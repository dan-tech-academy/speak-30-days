import { describe, expect, it } from "vitest";
import { apiRecording, type RecordingRow } from "./recording-api";

const row: RecordingRow = {
  id: "rec-1",
  plan_id: "plan-1",
  day_number: 2,
  kind: "video",
  mime_type: "video/webm",
  size_bytes: 1_000,
  duration_ms: 90_000,
  created_at: 1_700_000_000_000,
  cleaned_id: "ver-1",
  cleaned_status: "ready",
  cleaned_size_bytes: 800,
  cleaned_updated_at: 1_700_000_100_000,
  feedback_status: "ready",
  feedback_metrics_json: JSON.stringify({ rate: 150, rate_unit: "wpm", target_rate: 160, filler_count: 2, script_coverage: 0.9 }),
  day_title: "Day two",
  plan_status: "active",
  plan_language: "en",
};

describe("apiRecording", () => {
  it("keeps every field the recordings and plan APIs have returned", () => {
    const shaped = apiRecording(row, true);
    for (const key of [
      "id", "plan_id", "day_number", "kind", "mime_type", "size_bytes", "duration_ms", "created_at",
      "cleaned_id", "cleaned_status", "cleaned_size_bytes", "cleaned_updated_at", "feedback_status",
      "feedback_metrics_json", "day_title", "plan_language", "plan_status", "media_available", "feedback", "cleaned",
    ]) {
      expect(shaped).toHaveProperty(key);
    }
    expect(shaped.media_available).toBe(true);
    expect(shaped.cleaned).toEqual({ status: "ready", size_bytes: 800 });
    expect(shaped.feedback).toMatchObject({ status: "ready", rate: 150, rate_unit: "wpm", filler_count: 2, script_coverage: 0.9 });
  });

  it("returns null summaries when there is no feedback or clean-up version", () => {
    const shaped = apiRecording({ ...row, feedback_status: null, feedback_metrics_json: null, cleaned_id: null, cleaned_status: null }, false);
    expect(shaped.feedback).toBeNull();
    expect(shaped.cleaned).toBeNull();
  });

  it("omits malformed metrics instead of failing", () => {
    expect(apiRecording({ ...row, feedback_metrics_json: "{" }, false).feedback).toEqual({
      status: "ready", rate: null, rate_unit: null, target_rate: null, filler_count: null, script_coverage: null,
    });
  });
});
