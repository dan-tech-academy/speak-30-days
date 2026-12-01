import { beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, unknown>));
const generateFeedback = vi.hoisted(() => vi.fn());
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));
vi.mock("@/lib/claude", () => ({ generateFeedback }));

import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { GET, POST } from "./route";

const TAKE = "take-too-large";
let db: SqliteD1;
const run = vi.fn();

const aiCalls = () =>
  (db.sqlite.prepare("SELECT COALESCE(SUM(calls), 0) AS calls FROM ai_usage WHERE user_id = 'dev-dan'").get() as { calls: number }).calls;

function askForFeedback() {
  const request = new Request(`http://localhost/api/recordings/${TAKE}/feedback`, {
    method: "POST",
    headers: { cookie: "s30_session=dev-session-dan" },
  });
  return POST(request, { params: Promise.resolve({ id: TAKE }) });
}

beforeEach(() => {
  db = new SqliteD1().migrate({ seed: true });
  // A video take of 25 MB whose sound alone never reached the server: too large to transcribe whole
  db.sqlite.prepare(
    `INSERT INTO recordings (id, user_id, plan_id, day_number, kind, mime_type, r2_key, size_bytes, duration_ms, status, created_at)
     VALUES (?, 'dev-dan', 'dev-dan-explain', 9, 'video', 'video/webm', 'users/dev-dan/recordings/take-too-large.webm', ?, 88000, 'ready', 1)`,
  ).run(TAKE, 25 * 1024 * 1024);
  run.mockReset();
  workerEnv.DB = db.binding();
  workerEnv.AI = { run };
  workerEnv.RECORDINGS = { get: vi.fn() };
});

describe("asking for feedback on a take too large to transcribe", () => {
  it("fails at once on every try without spending the day's AI calls", async () => {
    const before = aiCalls();
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const answer = await askForFeedback();
      expect(await answer.json()).toMatchObject({ status: "failed", error: "feedback_source_too_large" });
    }
    expect(aiCalls()).toBe(before);
    expect(run).not.toHaveBeenCalled();
    expect(generateFeedback).not.toHaveBeenCalled();
  });
});

describe("the free analysis across attempts", () => {
  const FREE_TAKE = "dev-free-explain-d03-t1";
  const bindings = () =>
    (db.sqlite.prepare("SELECT COUNT(*) AS count FROM coaching_usage WHERE user_id = 'dev-free'").get() as { count: number }).count;

  function call(handler: typeof GET | typeof POST, method: "GET" | "POST") {
    const request = new Request(`http://localhost/api/recordings/${FREE_TAKE}/feedback`, {
      method,
      headers: { cookie: "s30_session=dev-session-free" },
    });
    return handler(request, { params: Promise.resolve({ id: FREE_TAKE }) });
  }

  beforeEach(() => {
    // The free account's analysis went to this take, and that first attempt was cut off without results.
    db.sqlite.prepare("DELETE FROM coaching_usage WHERE user_id = 'dev-free'").run();
    db.sqlite.prepare("INSERT INTO coaching_usage(user_id, created_at, recording_id) VALUES('dev-free', 1, ?)").run(FREE_TAKE);
    db.sqlite.prepare(
      `INSERT INTO recording_feedback(recording_id, user_id, status, ui_locale, error, created_at, updated_at)
       VALUES(?, 'dev-free', 'failed', 'en', 'feedback_interrupted', 1, 1)`,
    ).run(FREE_TAKE);
    workerEnv.RECORDINGS = { get: vi.fn(async () => ({ arrayBuffer: async () => new ArrayBuffer(8) })) };
  });

  it("gives it back when a retry of the interrupted analysis hears no speech", async () => {
    run.mockResolvedValue({ segments: [{ words: [{ word: "um", start: 0, end: 0.4 }] }] });
    const answer = await call(POST, "POST");
    expect(await answer.json()).toMatchObject({ status: "failed", error: "no_speech" });
    expect(bindings()).toBe(0);
  });

  it("shows the saved results again when a regeneration was interrupted", async () => {
    db.sqlite.prepare(
      "UPDATE recording_feedback SET status = 'processing', metrics_json = ?, error = NULL, updated_at = ? WHERE recording_id = ?",
    ).run(JSON.stringify({ rate: 150 }), Date.now() - 10 * 60 * 1000, FREE_TAKE);
    const answer = await call(GET, "GET");
    expect(await answer.json()).toMatchObject({ status: "ready", metrics: { rate: 150 }, error: null });
    expect(bindings()).toBe(1);
  });
});
