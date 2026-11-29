import { beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { settleInterruptedAttempt } from "./feedback-attempts";
import { migratedTestDatabase } from "./testing/sqlite-d1";

let db: D1Database;
let sqlite: DatabaseSync;

beforeEach(() => {
  ({ db, sqlite } = migratedTestDatabase());
});

function processing(metricsJson: string | null, feedbackJson: string | null, error: string | null, updatedAt: number) {
  sqlite.prepare(
    `INSERT INTO recording_feedback(recording_id, user_id, status, ui_locale, metrics_json, feedback_json, error, created_at, updated_at)
     VALUES('rec-1', 'user-1', 'processing', 'vi', ?, ?, ?, 1, ?)`,
  ).run(metricsJson, feedbackJson, error, updatedAt);
}

const row = () => sqlite.prepare("SELECT status, metrics_json, feedback_json, error, updated_at FROM recording_feedback WHERE recording_id = 'rec-1'").get();

describe("settleInterruptedAttempt", () => {
  it("shows the earlier results again when a regeneration is interrupted", async () => {
    processing("{\"rate\":150}", "{\"summary\":\"Good\"}", null, 1_000);
    expect(await settleInterruptedAttempt(db, "rec-1", "user-1", 1_000, 5_000)).toBe("ready");
    expect(row()).toEqual({ status: "ready", metrics_json: "{\"rate\":150}", feedback_json: "{\"summary\":\"Good\"}", error: null, updated_at: 5_000 });
  });

  it("keeps a metrics-only recording's coaching error so coaching can be retried", async () => {
    processing("{\"rate\":150}", null, "coach_unavailable", 1_000);
    expect(await settleInterruptedAttempt(db, "rec-1", "user-1", 1_000, 5_000)).toBe("ready");
    expect(row()).toMatchObject({ status: "ready", error: "coach_unavailable" });
  });

  it("marks a first analysis without results as interrupted", async () => {
    processing(null, null, null, 1_000);
    expect(await settleInterruptedAttempt(db, "rec-1", "user-1", 1_000, 5_000)).toBe("failed");
    expect(row()).toMatchObject({ status: "failed", error: "feedback_interrupted", updated_at: 5_000 });
  });

  it("leaves an attempt that moved on alone", async () => {
    processing(null, null, null, 2_000);
    expect(await settleInterruptedAttempt(db, "rec-1", "user-1", 1_000, 5_000)).toBeNull();
    expect(row()).toMatchObject({ status: "processing", updated_at: 2_000 });
  });
});
