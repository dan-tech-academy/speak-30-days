import { beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, unknown>));
/** What each request hands to waitUntil: work the runtime finishes even after the client disconnects. */
const kept = vi.hoisted(() => [] as Promise<unknown>[]);
vi.mock("cloudflare:workers", () => ({ env: workerEnv, waitUntil: (work: Promise<unknown>) => { kept.push(work); } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { firstFrameGif } from "@/lib/take-preview";
import { encodePreviewGif } from "@/lib/take-preview-encode";
import { GET, PUT } from "./route";

const VIDEO = "take-video";
const AUDIO = "take-audio";
/** Every upload attempt writes a file of its own under the take's folder. */
const KEY = new RegExp(`^users/dev-dan/recordings/${VIDEO}/preview-[0-9a-f-]{36}\\.gif$`);

/**
 * A recordings bucket that keeps what is written, enough for storing and serving a preview. With `hold`, a
 * write waits until the test lets it finish, so two attempts can overlap.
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

  async get(key: string) {
    const object = this.objects.get(key);
    if (!object) return null;
    return {
      size: object.bytes.length,
      body: new Response(object.bytes.slice()).body,
      arrayBuffer: async () => object.bytes.slice().buffer,
    };
  }

  async delete(key: string) {
    this.objects.delete(key);
  }
}

let db: SqliteD1;
let bucket: ObjectBucket;
let gif: Uint8Array;

/** Two frames of 8 by 6: gray, then gray with a red pixel. */
async function smallGif(): Promise<Uint8Array> {
  const gray = new Uint8ClampedArray(8 * 6 * 4).fill(128);
  const marked = gray.slice();
  marked.set([255, 0, 0, 255], 0);
  return (await encodePreviewGif([gray, marked], 8, 6))!;
}

function put(id: string, body: Uint8Array, { contentType = "image/gif", session = "dev-session-dan" } = {}) {
  const request = new Request(`http://localhost/api/recordings/${id}/preview`, {
    method: "PUT",
    headers: { cookie: `s30_session=${session}`, "content-length": String(body.length), "content-type": contentType },
    body: body.slice(),
  });
  return PUT(request, { params: Promise.resolve({ id }) });
}

function get(id: string, query = "", headers: Record<string, string> = {}) {
  const request = new Request(`http://localhost/api/recordings/${id}/preview${query}`, { headers: { cookie: "s30_session=dev-session-dan", ...headers } });
  return GET(request, { params: Promise.resolve({ id }) });
}

const usedBytes = () => (db.sqlite.prepare("SELECT storage_used_bytes AS used FROM users WHERE id = 'dev-dan'").get() as { used: number }).used;
const previewOf = (id: string) => db.sqlite.prepare("SELECT preview_r2_key AS key, preview_size_bytes AS size FROM recordings WHERE id = ?").get(id) as { key: string | null; size: number };

beforeEach(async () => {
  db = new SqliteD1().migrate({ seed: true });
  const insert = db.sqlite.prepare(
    `INSERT INTO recordings (id, user_id, plan_id, day_number, kind, mime_type, r2_key, size_bytes, status, created_at)
     VALUES (?, 'dev-dan', 'dev-dan-explain', 9, ?, ?, ?, 1000, 'ready', 1)`,
  );
  insert.run(VIDEO, "video", "video/webm", `u/${VIDEO}.webm`);
  insert.run(AUDIO, "audio", "audio/webm", `u/${AUDIO}.webm`);
  bucket = new ObjectBucket();
  workerEnv.DB = db.binding();
  workerEnv.RECORDINGS = bucket;
  kept.length = 0;
  gif = await smallGif();
});

describe("storing a take's GIF preview", () => {
  it("keeps the GIF beside the take and counts it in the storage used", async () => {
    const before = usedBytes();
    const response = await put(VIDEO, gif);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, preview_size_bytes: gif.length });
    const stored = previewOf(VIDEO);
    expect(stored).toEqual({ key: expect.stringMatching(KEY), size: gif.length });
    expect([...bucket.objects.keys()]).toEqual([stored.key]);
    expect(bucket.objects.get(stored.key!)).toEqual({ bytes: gif, contentType: "image/gif" });
    expect(usedBytes()).toBe(before + gif.length);
  });

  it("keeps the first preview when the take already has one", async () => {
    await put(VIDEO, gif);
    const first = previewOf(VIDEO);
    const before = usedBytes();
    const again = await put(VIDEO, gif);
    expect(again.status).toBe(409);
    expect(await again.json()).toEqual({ error: "preview_conflict" });
    expect(previewOf(VIDEO)).toEqual(first);
    expect([...bucket.objects.keys()]).toEqual([first.key]);
    expect(usedBytes()).toBe(before);
  });

  it("charges what it keeps when two attempts overlap, whichever finishes writing last", async () => {
    // Both attempts pass the take's check before either is recorded. The larger one writes last, and must not
    // replace the smaller one that was counted.
    const large = new Uint8Array(gif.length + 500);
    large.set(gif);
    bucket.hold = true;
    const before = usedBytes();
    const small = put(VIDEO, gif);
    await vi.waitFor(() => expect(bucket.held).toHaveLength(1));
    const late = put(VIDEO, large);
    await vi.waitFor(() => expect(bucket.held).toHaveLength(2));
    bucket.finishNext();
    expect((await small).status).toBe(200);
    bucket.finishNext();
    expect((await late).status).toBe(409);

    const stored = previewOf(VIDEO);
    expect(stored.size).toBe(gif.length);
    expect([...bucket.objects.keys()]).toEqual([stored.key]);
    expect(bucket.objects.get(stored.key!)?.bytes).toEqual(gif);
    expect(usedBytes()).toBe(before + gif.length);
  });

  it("finishes an attempt whose client goes away, so its file is still counted", async () => {
    // The runtime may stop a request once its client disconnects, but not the work handed to waitUntil. That work
    // has to be the whole attempt, through to its answer, and it has to be handed over before the file is written.
    bucket.hold = true;
    const before = usedBytes();
    const answer = put(VIDEO, gif);
    await vi.waitFor(() => expect(bucket.held).toHaveLength(1));
    expect(kept).toHaveLength(1);
    bucket.finishNext();
    expect(await kept[0]).toBe(await answer);
    expect(previewOf(VIDEO)).toEqual({ key: expect.stringMatching(KEY), size: gif.length });
    expect(usedBytes()).toBe(before + gif.length);
  });

  it("removes the file of an attempt that cannot be recorded", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(db, "batch").mockRejectedValueOnce(new Error("D1 is unavailable"));
    const before = usedBytes();
    const response = await put(VIDEO, gif);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "preview_save_failed" });
    expect(bucket.objects.size).toBe(0);
    expect(previewOf(VIDEO)).toEqual({ key: null, size: 0 });
    expect(usedBytes()).toBe(before);
    error.mockRestore();
  });

  it("refuses anything that is not a whole GIF", async () => {
    const page = new TextEncoder().encode("<html><script>alert(1)</script></html>");
    expect((await put(VIDEO, page)).status).toBe(415);
    expect((await put(VIDEO, gif.subarray(0, 30))).status).toBe(415);
    expect((await put(VIDEO, gif, { contentType: "image/png" })).status).toBe(415);
    expect(bucket.objects.size).toBe(0);
    expect(previewOf(VIDEO)).toEqual({ key: null, size: 0 });
  });

  it("gives an audio take no preview", async () => {
    const response = await put(AUDIO, gif);
    expect(response.status).toBe(409);
    expect(bucket.objects.size).toBe(0);
  });

  it("leaves nothing behind when the storage is full", async () => {
    // The quota follows the plan on every request, so the storage fills up instead.
    db.sqlite.prepare("UPDATE users SET storage_used_bytes = storage_quota_bytes - 10 WHERE id = 'dev-dan'").run();
    const before = usedBytes();
    const response = await put(VIDEO, gif);
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "quota_exceeded" });
    expect(bucket.objects.size).toBe(0);
    expect(previewOf(VIDEO)).toEqual({ key: null, size: 0 });
    expect(usedBytes()).toBe(before);
  });

  it("does not find another person's take", async () => {
    const response = await put(VIDEO, gif, { session: "dev-session-free" });
    expect(response.status).toBe(404);
    expect(bucket.objects.size).toBe(0);
  });
});

describe("serving a take's GIF preview", () => {
  it("serves the GIF, and its first frame alone for reduced motion", async () => {
    await put(VIDEO, gif);
    const moving = await get(VIDEO);
    expect(moving.status).toBe(200);
    expect(moving.headers.get("content-type")).toBe("image/gif");
    expect(moving.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await moving.arrayBuffer())).toEqual(gif);

    const still = await get(VIDEO, "?still=1");
    expect(still.status).toBe(200);
    expect(new Uint8Array(await still.arrayBuffer())).toEqual(firstFrameGif(gif));
    expect(still.headers.get("etag")).not.toBe(moving.headers.get("etag"));
  });

  it("lets the browser keep a preview only by asking again, so a deleted or signed-out one stops showing", async () => {
    await put(VIDEO, gif);
    const first = await get(VIDEO);
    expect(first.headers.get("cache-control")).toBe("private, no-cache");
    const tag = first.headers.get("etag")!;
    expect(tag).toMatch(/^"preview-[0-9a-f-]{36}\.gif"$/);

    const unchanged = await get(VIDEO, "", { "if-none-match": `W/${tag}` });
    expect(unchanged.status).toBe(304);
    expect(await unchanged.text()).toBe("");

    db.sqlite.prepare("UPDATE recordings SET preview_r2_key = NULL WHERE id = ?").run(VIDEO);
    expect((await get(VIDEO, "", { "if-none-match": tag })).status).toBe(404);
    const signedOut = new Request(`http://localhost/api/recordings/${VIDEO}/preview`, { headers: { "if-none-match": tag } });
    expect((await GET(signedOut, { params: Promise.resolve({ id: VIDEO }) })).status).toBe(401);
  });

  it("answers 404 for a take without a preview", async () => {
    expect((await get(VIDEO)).status).toBe(404);
    expect((await get("no-such-take")).status).toBe(404);
  });
});
