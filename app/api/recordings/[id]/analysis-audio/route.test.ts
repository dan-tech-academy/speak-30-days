import { beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, unknown>));
/** What each request hands to waitUntil: work the runtime finishes even after the client disconnects. */
const kept = vi.hoisted(() => [] as Promise<unknown>[]);
vi.mock("cloudflare:workers", () => ({ env: workerEnv, waitUntil: (work: Promise<unknown>) => { kept.push(work); } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { PUT } from "./route";

const VIDEO = "take-video";
/** Every upload attempt writes a file of its own under the take's folder. */
const KEY = new RegExp(`^users/dev-dan/recordings/${VIDEO}/analysis-[0-9a-f-]{36}\\.webm$`);

/**
 * A recordings bucket that keeps what is written. With `hold`, a write waits until the test lets it finish, so two
 * attempts can overlap.
 */
class ObjectBucket {
  readonly objects = new Map<string, { bytes: Uint8Array; contentType?: string }>();
  readonly held: Array<() => void> = [];
  hold = false;

  async put(key: string, body: ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }) {
    if (this.hold) await new Promise<void>((resolve) => this.held.push(resolve));
    this.objects.set(key, { bytes: new Uint8Array(body.slice(0)), contentType: options?.httpMetadata?.contentType });
    return { size: body.byteLength };
  }

  finishNext() {
    this.held.shift()?.();
  }

  async delete(key: string) {
    this.objects.delete(key);
  }
}

let db: SqliteD1;
let bucket: ObjectBucket;

function put(id: string, body: Uint8Array) {
  const request = new Request(`http://localhost/api/recordings/${id}/analysis-audio`, {
    method: "PUT",
    headers: { cookie: "s30_session=dev-session-dan", "content-length": String(body.length), "content-type": "audio/webm" },
    body: body.slice(),
  });
  return PUT(request, { params: Promise.resolve({ id }) });
}

const usedBytes = () => (db.sqlite.prepare("SELECT storage_used_bytes AS used FROM users WHERE id = 'dev-dan'").get() as { used: number }).used;
const analysisOf = (id: string) =>
  db.sqlite.prepare("SELECT analysis_r2_key AS key, analysis_size_bytes AS size FROM recordings WHERE id = ?").get(id) as { key: string | null; size: number };

beforeEach(() => {
  db = new SqliteD1().migrate({ seed: true });
  db.sqlite.prepare(
    `INSERT INTO recordings (id, user_id, plan_id, day_number, kind, mime_type, r2_key, size_bytes, status, created_at)
     VALUES (?, 'dev-dan', 'dev-dan-explain', 9, 'video', 'video/webm', ?, 1000, 'ready', 1)`,
  ).run(VIDEO, `users/dev-dan/recordings/${VIDEO}.webm`);
  bucket = new ObjectBucket();
  workerEnv.DB = db.binding();
  workerEnv.RECORDINGS = bucket;
  kept.length = 0;
});

describe("storing a video take's sound for the analysis", () => {
  it("keeps the sound beside the take and counts it in the storage used", async () => {
    const sound = new Uint8Array([1, 2, 3, 4, 5]);
    const before = usedBytes();
    const response = await put(VIDEO, sound);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, analysis_size_bytes: sound.length });
    const stored = analysisOf(VIDEO);
    expect(stored).toEqual({ key: expect.stringMatching(KEY), size: sound.length });
    expect([...bucket.objects.keys()]).toEqual([stored.key]);
    expect(bucket.objects.get(stored.key!)).toEqual({ bytes: sound, contentType: "audio/webm" });
    expect(usedBytes()).toBe(before + sound.length);
  });

  it("charges what it keeps when two attempts overlap, whichever finishes writing last", async () => {
    // Both attempts pass the take's check before either is recorded. The larger one writes last, and must not
    // replace the smaller one that was counted.
    const small = new Uint8Array([1, 2, 3, 4]);
    const large = new Uint8Array(64 * 1024).fill(7);
    bucket.hold = true;
    const before = usedBytes();
    const first = put(VIDEO, small);
    await vi.waitFor(() => expect(bucket.held).toHaveLength(1));
    const late = put(VIDEO, large);
    await vi.waitFor(() => expect(bucket.held).toHaveLength(2));
    bucket.finishNext();
    expect((await first).status).toBe(200);
    bucket.finishNext();
    const lost = await late;
    expect(lost.status).toBe(409);
    expect(await lost.json()).toEqual({ error: "analysis_audio_conflict" });

    const stored = analysisOf(VIDEO);
    expect(stored.size).toBe(small.length);
    expect([...bucket.objects.keys()]).toEqual([stored.key]);
    expect(bucket.objects.get(stored.key!)?.bytes).toEqual(small);
    expect(usedBytes()).toBe(before + small.length);
  });

  it("finishes an attempt whose client goes away, so its file is still counted", async () => {
    // The runtime may stop a request once its client disconnects, but not the work handed to waitUntil. That work
    // has to be the whole attempt, through to its answer, and it has to be handed over before the file is written.
    const sound = new Uint8Array([1, 2, 3, 4]);
    bucket.hold = true;
    const before = usedBytes();
    const answer = put(VIDEO, sound);
    await vi.waitFor(() => expect(bucket.held).toHaveLength(1));
    expect(kept).toHaveLength(1);
    bucket.finishNext();
    expect(await kept[0]).toBe(await answer);
    expect(analysisOf(VIDEO)).toEqual({ key: expect.stringMatching(KEY), size: sound.length });
    expect(usedBytes()).toBe(before + sound.length);
  });

  it("removes the file of an attempt that cannot be recorded", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(db, "batch").mockRejectedValueOnce(new Error("D1 is unavailable"));
    const before = usedBytes();
    const response = await put(VIDEO, new Uint8Array([1, 2, 3, 4]));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "analysis_audio_save_failed" });
    expect(bucket.objects.size).toBe(0);
    expect(analysisOf(VIDEO)).toEqual({ key: null, size: 0 });
    expect(usedBytes()).toBe(before);
    error.mockRestore();
  });

  it("leaves nothing behind when the storage is full", async () => {
    // The quota follows the plan on every request, so the storage fills up instead.
    db.sqlite.prepare("UPDATE users SET storage_used_bytes = storage_quota_bytes - 2 WHERE id = 'dev-dan'").run();
    const before = usedBytes();
    const response = await put(VIDEO, new Uint8Array([1, 2, 3, 4]));
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "quota_exceeded" });
    expect(bucket.objects.size).toBe(0);
    expect(analysisOf(VIDEO)).toEqual({ key: null, size: 0 });
    expect(usedBytes()).toBe(before);
  });
});
