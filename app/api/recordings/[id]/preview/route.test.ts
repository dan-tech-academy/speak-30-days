import { beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, unknown>));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { firstFrameGif } from "@/lib/take-preview";
import { encodePreviewGif } from "@/lib/take-preview-encode";
import { GET, PUT } from "./route";

const VIDEO = "take-video";
const AUDIO = "take-audio";
const KEY = `users/dev-dan/recordings/${VIDEO}/preview.gif`;

/** A recordings bucket that keeps what is written, enough for storing and serving a preview. */
class ObjectBucket {
  readonly objects = new Map<string, { bytes: Uint8Array; contentType?: string }>();

  async put(key: string, body: ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }) {
    this.objects.set(key, { bytes: new Uint8Array(body.slice(0)), contentType: options?.httpMetadata?.contentType });
    return { size: body.byteLength };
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

function get(id: string, query = "") {
  const request = new Request(`http://localhost/api/recordings/${id}/preview${query}`, { headers: { cookie: "s30_session=dev-session-dan" } });
  return GET(request, { params: Promise.resolve({ id }) });
}

const usedBytes = () => (db.sqlite.prepare("SELECT storage_used_bytes AS used FROM users WHERE id = 'dev-dan'").get() as { used: number }).used;
const previewOf = (id: string) => db.sqlite.prepare("SELECT preview_r2_key AS key, preview_size_bytes AS size FROM recordings WHERE id = ?").get(id);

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
  gif = await smallGif();
});

describe("storing a take's GIF preview", () => {
  it("keeps the GIF beside the take and counts it in the storage used", async () => {
    const before = usedBytes();
    const response = await put(VIDEO, gif);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, preview_size_bytes: gif.length });
    expect(bucket.objects.get(KEY)).toEqual({ bytes: gif, contentType: "image/gif" });
    expect(previewOf(VIDEO)).toEqual({ key: KEY, size: gif.length });
    expect(usedBytes()).toBe(before + gif.length);
  });

  it("keeps the first preview when the take already has one", async () => {
    await put(VIDEO, gif);
    const before = usedBytes();
    const again = await put(VIDEO, gif);
    expect(again.status).toBe(409);
    expect(await again.json()).toEqual({ error: "preview_conflict" });
    expect(bucket.objects.has(KEY)).toBe(true);
    expect(usedBytes()).toBe(before);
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
    expect(moving.headers.get("cache-control")).toContain("private");
    expect(new Uint8Array(await moving.arrayBuffer())).toEqual(gif);

    const still = await get(VIDEO, "?still=1");
    expect(still.status).toBe(200);
    expect(new Uint8Array(await still.arrayBuffer())).toEqual(firstFrameGif(gif));
  });

  it("answers 404 for a take without a preview", async () => {
    expect((await get(VIDEO)).status).toBe(404);
    expect((await get("no-such-take")).status).toBe(404);
  });
});
