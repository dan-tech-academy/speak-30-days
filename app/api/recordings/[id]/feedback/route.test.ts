import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, unknown>));
const generateFeedback = vi.hoisted(() => vi.fn());
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));
vi.mock("@/lib/claude", () => ({ generateFeedback }));

import { keepTakeScripts } from "@/lib/day-script";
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

describe("feedback on a take whose day's script changed after it was recorded", () => {
  const OLD = "Two years ago I broke a demo in front of forty developers.";
  const NEW = "Last spring my laptop died halfway through a conference talk.";
  let quiet: ReturnType<typeof vi.spyOn>;
  const spoken = OLD.replace(/[.,]/g, "").split(" ").map((word, index) => ({ word, start: index * 0.5, end: index * 0.5 + 0.4 }));

  function addTake(id: string) {
    db.sqlite.prepare(
      `INSERT INTO recordings (id, user_id, plan_id, day_number, kind, mime_type, r2_key, size_bytes, duration_ms, status, created_at)
       VALUES (?, 'dev-dan', 'dev-dan-explain', 9, 'audio', 'audio/webm', ?, 4096, 30000, 'ready', 1)`,
    ).run(id, `users/dev-dan/recordings/${id}.webm`);
  }

  function askFor(id: string) {
    const request = new Request(`http://localhost/api/recordings/${id}/feedback`, { method: "POST", headers: { cookie: "s30_session=dev-session-dan" } });
    return POST(request, { params: Promise.resolve({ id }) });
  }

  /** Replaces day 9's script the way every script write does: the takes keep the text first. */
  async function replaceScript(script: string) {
    const binding = db.binding();
    await binding.batch([
      keepTakeScripts(binding, "dev-dan-explain", 9),
      binding.prepare("UPDATE plan_days SET script = ? WHERE plan_id = 'dev-dan-explain' AND day_number = 9").bind(script),
    ]);
  }

  beforeEach(async () => {
    db.sqlite.prepare("UPDATE plan_days SET script = ? WHERE plan_id = 'dev-dan-explain' AND day_number = 9").run(OLD);
    workerEnv.ANTHROPIC_API_KEY = "sk-ant-test";
    workerEnv.RECORDINGS = { get: vi.fn(async () => ({ arrayBuffer: async () => new ArrayBuffer(8) })) };
    run.mockResolvedValue({ segments: [{ words: spoken }] });
    generateFeedback.mockReset();
    generateFeedback.mockRejectedValue(new Error("the coach is not under test"));
    quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    delete workerEnv.ANTHROPIC_API_KEY;
    quiet.mockRestore();
  });

  it("scores a take against the script it was recorded with", async () => {
    addTake("take-before-edit");
    await replaceScript(NEW);

    const answer = await askFor("take-before-edit");

    expect(await answer.json()).toMatchObject({ status: "ready", metrics: { script_coverage: 1 } });
    expect(generateFeedback).toHaveBeenCalledWith(expect.objectContaining({ script: OLD }), "dev-dan");
  });

  it("scores a take recorded after the change against the day's current script", async () => {
    await replaceScript(NEW);
    addTake("take-after-edit");

    const answer = await askFor("take-after-edit");

    expect(await answer.json()).toMatchObject({ status: "ready" });
    expect(generateFeedback).toHaveBeenCalledWith(expect.objectContaining({ script: NEW }), "dev-dan");
    expect(db.sqlite.prepare("SELECT script FROM recordings WHERE id = 'take-after-edit'").get()).toEqual({ script: null });
  });
});
