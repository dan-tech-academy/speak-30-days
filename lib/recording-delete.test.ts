import { beforeEach, describe, expect, it } from "vitest";
import { MemoryBucket, SqliteD1 } from "./testing/sqlite-d1";
import { deleteJourney, deleteRecording } from "./recording-delete";

const DAN = "dev-dan";
const EXPLAIN = "dev-dan-explain";
const PITCH = "dev-dan-pitch";
const DAY_ONE = `${EXPLAIN}-d01-t2`;

let db: SqliteD1;
let bucket: MemoryBucket;

const scalar = (sql: string, ...params: Array<string | number>) =>
  Object.values(db.sqlite.prepare(sql).get(...params) as Record<string, unknown>)[0];

beforeEach(() => {
  db = new SqliteD1().migrate({ seed: true });
  const keys = (db.sqlite.prepare("SELECT r2_key FROM recordings").all() as Array<{ r2_key: string }>).map((row) => row.r2_key);
  // Day 1's second take also has an analysis sidecar, a GIF preview, a cleaned copy and leftover clean-up work files.
  db.sqlite.prepare(
    "UPDATE recordings SET analysis_r2_key = ?, analysis_size_bytes = 1000, preview_r2_key = ?, preview_size_bytes = 300 WHERE id = ?",
  ).run(`users/${DAN}/recordings/${DAY_ONE}/analysis.webm`, `users/${DAN}/recordings/${DAY_ONE}/preview.gif`, DAY_ONE);
  db.sqlite.prepare(
    `INSERT INTO recording_versions(id, recording_id, user_id, kind, status, options_json, r2_key, size_bytes, created_at, updated_at)
     VALUES('version-1', ?, ?, 'cleaned', 'ready', '{}', 'cleaned/version-1.mp4', 5000, 1, 1)`,
  ).run(DAY_ONE, DAN);
  db.sqlite.prepare("UPDATE users SET storage_used_bytes = storage_used_bytes + 6300 WHERE id = ?").run(DAN);
  bucket = new MemoryBucket([
    ...keys,
    `users/${DAN}/recordings/${DAY_ONE}/analysis.webm`,
    `users/${DAN}/recordings/${DAY_ONE}/preview.gif`,
    "cleaned/version-1.mp4",
    "work/version-1/part-1.mp3",
    "work/version-1/part-2.mp3",
  ]);
});

const bindings = () => ({ DB: db.binding(), RECORDINGS: bucket.binding() });
const storage = () => scalar("SELECT storage_used_bytes FROM users WHERE id = ?", DAN) as number;
const sizeOf = (planId: string) => scalar("SELECT COALESCE(SUM(size_bytes), 0) FROM recordings WHERE plan_id = ?", planId) as number;

describe("deleting a take", () => {
  it("removes its file, sidecar, preview, cleaned copy and work files and gives the storage back", async () => {
    const before = storage();
    const size = scalar("SELECT size_bytes FROM recordings WHERE id = ?", DAY_ONE) as number;
    expect(await deleteRecording(bindings(), DAN, DAY_ONE)).toBe(true);
    expect(storage()).toBe(before - size - 1000 - 300 - 5000);
    expect([...bucket.keys].filter((key) => key.includes(DAY_ONE) || key.includes("version-1"))).toEqual([]);
    expect(scalar("SELECT COUNT(*) FROM recordings WHERE id = ?", DAY_ONE)).toBe(0);
    expect(scalar("SELECT COUNT(*) FROM recording_feedback WHERE recording_id = ?", DAY_ONE)).toBe(0);
    expect(scalar("SELECT COUNT(*) FROM self_ratings WHERE recording_id = ?", DAY_ONE)).toBe(0);
    expect(scalar("SELECT completed_local_date FROM plan_days WHERE plan_id = ? AND day_number = 1", EXPLAIN)).toBe("2026-11-21");
    expect(scalar("SELECT COUNT(*) FROM coaching_usage WHERE recording_id = ?", DAY_ONE)).toBe(1);
  });

  it("gives the AI analysis back when the take had no results saved yet", async () => {
    // The analysis was bound to the take, but it was deleted while the analysis still ran.
    db.sqlite.prepare(
      "UPDATE recording_feedback SET status = 'processing', metrics_json = NULL, feedback_json = NULL WHERE recording_id = ?",
    ).run(DAY_ONE);
    expect(await deleteRecording(bindings(), DAN, DAY_ONE)).toBe(true);
    expect(scalar("SELECT COUNT(*) FROM coaching_usage WHERE recording_id = ?", DAY_ONE)).toBe(0);
  });

  it("keeps the analysis of an analysed take that two requests delete at once", async () => {
    // Both requests find the take before either batch runs; the second batch then finds it gone.
    await Promise.all([deleteRecording(bindings(), DAN, DAY_ONE), deleteRecording(bindings(), DAN, DAY_ONE)]);
    expect(scalar("SELECT COUNT(*) FROM recordings WHERE id = ?", DAY_ONE)).toBe(0);
    expect(scalar("SELECT COUNT(*) FROM coaching_usage WHERE recording_id = ?", DAY_ONE)).toBe(1);
  });

  it("refuses another person's take", async () => {
    expect(await deleteRecording(bindings(), "dev-free", DAY_ONE)).toBe(false);
    expect(scalar("SELECT COUNT(*) FROM recordings WHERE id = ?", DAY_ONE)).toBe(1);
  });
});

describe("deleting a journey", () => {
  it("deletes every take of the journey through the take path, then the journey", async () => {
    const before = storage();
    const explainBytes = sizeOf(EXPLAIN);
    const pitchKeys = [...bucket.keys].filter((key) => key.includes(PITCH));
    const coachingBefore = scalar("SELECT COUNT(*) FROM coaching_usage WHERE user_id = ?", DAN);

    expect(await deleteJourney(bindings(), DAN, EXPLAIN)).toBe(true);

    expect(storage()).toBe(before - explainBytes - 1000 - 300 - 5000);
    expect([...bucket.keys].filter((key) => key.includes(EXPLAIN) || key.includes("version-1"))).toEqual([]);
    expect([...bucket.keys].filter((key) => key.includes(PITCH))).toEqual(pitchKeys);
    for (const table of ["recordings", "plan_days"]) {
      expect(scalar(`SELECT COUNT(*) FROM ${table} WHERE plan_id = ?`, EXPLAIN)).toBe(0);
    }
    expect(scalar("SELECT COUNT(*) FROM plans WHERE id = ?", EXPLAIN)).toBe(0);
    expect(scalar("SELECT COUNT(*) FROM recording_feedback WHERE user_id = ?", DAN)).toBe(0);
    expect(scalar("SELECT COUNT(*) FROM self_ratings WHERE user_id = ?", DAN)).toBe(0);
    expect(scalar("SELECT COUNT(*) FROM recordings WHERE plan_id = ?", PITCH)).toBe(3);
    // Every analysis bound to the journey's takes saved results, so deleting the journey gives none of them back.
    expect(scalar("SELECT COUNT(*) FROM coaching_usage WHERE user_id = ?", DAN)).toBe(coachingBefore);
  });

  it("removes the file of an unfinished upload without touching storage", async () => {
    db.sqlite.prepare(
      `INSERT INTO recordings(id, user_id, plan_id, day_number, kind, mime_type, r2_key, size_bytes, status, created_at)
       VALUES('pending-1', ?, ?, 4, 'audio', 'audio/webm', 'u/pending-1.webm', 10, 'pending', 1)`,
    ).run(DAN, PITCH);
    bucket.keys.add("u/pending-1.webm");
    const before = storage();
    const pitchBytes = sizeOf(PITCH) - 10;
    expect(await deleteJourney(bindings(), DAN, PITCH)).toBe(true);
    expect(bucket.keys.has("u/pending-1.webm")).toBe(false);
    expect(storage()).toBe(before - pitchBytes);
    expect(scalar("SELECT COUNT(*) FROM recordings WHERE plan_id = ?", PITCH)).toBe(0);
  });

  it("refuses another person's journey and changes nothing", async () => {
    const keys = bucket.keys.size;
    expect(await deleteJourney(bindings(), "dev-free", EXPLAIN)).toBe(false);
    expect(bucket.keys.size).toBe(keys);
    expect(scalar("SELECT COUNT(*) FROM recordings WHERE plan_id = ?", EXPLAIN)).toBe(12);
  });
});
