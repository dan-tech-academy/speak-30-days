import { beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { freeAiUsage, keepCoachingBound, releaseCoachingOnDelete, releaseUnusedCoaching, reserveCoaching } from "./coaching-usage";
import { migratedTestDatabase } from "./testing/sqlite-d1";

const free = { id: "user-1", polar_pro_until: null, sepay_pro_until: null };
const pro = { id: "user-1", polar_pro_until: Date.now() + 86_400_000, sepay_pro_until: null };

let db: D1Database;
let sqlite: DatabaseSync;

beforeEach(() => {
  ({ db, sqlite } = migratedTestDatabase());
});

function recording(id: string) {
  sqlite.prepare(
    `INSERT INTO recordings(id, user_id, plan_id, day_number, kind, mime_type, r2_key, size_bytes, status, created_at)
     VALUES(?, 'user-1', 'plan-1', 1, 'audio', 'audio/webm', ?, 1, 'ready', 1)`,
  ).run(id, `u/user-1/${id}.webm`);
}

/** Writes the feedback row an analysis attempt leaves behind. */
function attempt(recordingId: string, status: "processing" | "ready" | "failed", updatedAt: number, withResults = false) {
  sqlite.prepare(
    `INSERT INTO recording_feedback(recording_id, user_id, status, ui_locale, metrics_json, created_at, updated_at)
     VALUES(?, 'user-1', ?, 'vi', ?, ?, ?)
     ON CONFLICT(recording_id) DO UPDATE SET status = excluded.status, metrics_json = excluded.metrics_json,
       updated_at = excluded.updated_at`,
  ).run(recordingId, status, withResults ? "{}" : null, updatedAt, updatedAt);
}

/** What the deletion route's batch does, in the same order. */
async function deleteRecording(id: string) {
  await releaseCoachingOnDelete(db, "user-1", id).run();
  sqlite.prepare("DELETE FROM recording_feedback WHERE recording_id = ?").run(id);
  sqlite.prepare("DELETE FROM recordings WHERE id = ?").run(id);
}

describe("free AI analysis binding", () => {
  it("gives the analysis back when the first attempt produces nothing", async () => {
    recording("rec-1");
    expect(await reserveCoaching(db, free, "rec-1")).toMatchObject({ allowed: true, fresh: true });
    attempt("rec-1", "processing", 1_000);
    await releaseUnusedCoaching(db, free.id, "rec-1", 1_000);
    expect(await freeAiUsage(db, free.id)).toBe(0);
    expect(await reserveCoaching(db, free, "rec-2")).toMatchObject({ allowed: true });
  });

  it("gives it back when a retry of an interrupted analysis produces nothing", async () => {
    recording("rec-1");
    await reserveCoaching(db, free, "rec-1");
    attempt("rec-1", "failed", 1_000); // the first attempt was cut off and later marked interrupted
    expect(await reserveCoaching(db, free, "rec-1")).toMatchObject({ allowed: true, fresh: false });
    attempt("rec-1", "processing", 2_000);
    await releaseUnusedCoaching(db, free.id, "rec-1", 2_000);
    expect(await reserveCoaching(db, free, "rec-2")).toMatchObject({ allowed: true, fresh: true });
  });

  it("keeps the analysis once the recording has results", async () => {
    recording("rec-1");
    await reserveCoaching(db, free, "rec-1");
    attempt("rec-1", "processing", 2_000, true); // a retry on a recording whose metrics were already saved
    await releaseUnusedCoaching(db, free.id, "rec-1", 2_000);
    expect(await freeAiUsage(db, free.id, "rec-2")).toBe(1);
    expect(await reserveCoaching(db, free, "rec-2")).toEqual({ allowed: false, usageId: null, fresh: false });
  });

  it("keeps the analysis while a newer attempt on the recording is running", async () => {
    recording("rec-1");
    await reserveCoaching(db, free, "rec-1");
    attempt("rec-1", "processing", 3_000);
    await releaseUnusedCoaching(db, free.id, "rec-1", 2_000);
    expect(await freeAiUsage(db, free.id)).toBe(1);
  });

  it("binds a recording again once its results are saved after an older attempt released it", async () => {
    recording("rec-1");
    await reserveCoaching(db, free, "rec-1");
    attempt("rec-1", "processing", 1_000);
    await releaseUnusedCoaching(db, free.id, "rec-1", 1_000);
    attempt("rec-1", "ready", 1_500, true); // a slower attempt finishes with results
    await keepCoachingBound(db, free.id, "rec-1");
    await keepCoachingBound(db, free.id, "rec-1");
    expect(await freeAiUsage(db, free.id)).toBe(1);
    expect(await reserveCoaching(db, free, "rec-1")).toMatchObject({ allowed: true, fresh: false });
  });

  it("never refunds an analysed take that is deleted while a retry runs", async () => {
    recording("rec-1");
    await reserveCoaching(db, free, "rec-1");
    attempt("rec-1", "ready", 1_000, true);
    await reserveCoaching(db, free, "rec-1"); // the retry reuses the binding
    attempt("rec-1", "processing", 2_000, true);
    await deleteRecording("rec-1");
    await releaseUnusedCoaching(db, free.id, "rec-1", 2_000); // the retry then fails to read the deleted audio
    expect(await freeAiUsage(db, free.id)).toBe(1);
    expect(await reserveCoaching(db, free, "rec-2")).toMatchObject({ allowed: false });
  });

  it("refunds nothing when the same analysed take is deleted twice at once", async () => {
    recording("rec-1");
    await reserveCoaching(db, free, "rec-1");
    attempt("rec-1", "ready", 1_000, true);
    await deleteRecording("rec-1");
    await deleteRecording("rec-1"); // a second request passed the lookup before the first batch ran
    expect(await freeAiUsage(db, free.id)).toBe(1);
    expect(await reserveCoaching(db, free, "rec-2")).toMatchObject({ allowed: false });
  });

  it("refunds a take deleted before it had results, even when its attempt finishes later", async () => {
    recording("rec-1");
    await reserveCoaching(db, free, "rec-1");
    attempt("rec-1", "processing", 1_000);
    await deleteRecording("rec-1");
    await keepCoachingBound(db, free.id, "rec-1"); // the attempt finishes, but its results had nowhere to go
    expect(await freeAiUsage(db, free.id)).toBe(0);
    expect(await reserveCoaching(db, free, "rec-2")).toMatchObject({ allowed: true, fresh: true });
  });

  it("counts analyses from before they were bound to recordings", async () => {
    sqlite.prepare("INSERT INTO coaching_usage(user_id, created_at) VALUES('user-1', 1)").run();
    expect(await freeAiUsage(db, free.id, "rec-1")).toBe(1);
    expect(await reserveCoaching(db, free, "rec-1")).toMatchObject({ allowed: false });
  });

  it("records every Pro analysis without a limit", async () => {
    for (const id of ["rec-1", "rec-2", "rec-3"]) {
      expect(await reserveCoaching(db, pro, id)).toMatchObject({ allowed: true, fresh: true });
    }
    expect(await freeAiUsage(db, pro.id)).toBe(3);
    expect(await reserveCoaching(db, free, "rec-4")).toMatchObject({ allowed: false });
  });
});
