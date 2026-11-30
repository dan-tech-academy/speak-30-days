import { beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, unknown>));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { PUT } from "./route";

const TAKE = "take-retry";
const KEY = `users/dev-dan/recordings/${TAKE}.webm`;

/** A recordings bucket whose writes wait until the test lets them finish, so two attempts can overlap. */
class HeldBucket {
  readonly sizes = new Map<string, number>();
  readonly held: Array<() => void> = [];
  hold = true;

  async put(key: string, body: ReadableStream) {
    const size = (await new Response(body).arrayBuffer()).byteLength;
    if (this.hold) await new Promise<void>((resolve) => this.held.push(resolve));
    this.sizes.set(key, size);
    return { size };
  }

  async delete(key: string) {
    this.sizes.delete(key);
  }

  finishNext() {
    this.held.shift()?.();
  }
}

let db: SqliteD1;
let bucket: HeldBucket;

function attempt(bytes: number[], contentLength = bytes.length) {
  const request = new Request(`http://localhost/api/recordings/${TAKE}/upload?duration_ms=88000`, {
    method: "PUT",
    headers: { cookie: "s30_session=dev-session-dan", "content-length": String(contentLength), "content-type": "video/webm" },
    body: new Uint8Array(bytes),
  });
  return PUT(request, { params: Promise.resolve({ id: TAKE }) });
}

const usedBytes = () => (db.sqlite.prepare("SELECT storage_used_bytes AS used FROM users WHERE id = 'dev-dan'").get() as { used: number }).used;
const takeStatus = () => (db.sqlite.prepare("SELECT status FROM recordings WHERE id = ?").get(TAKE) as { status: string }).status;

beforeEach(() => {
  db = new SqliteD1().migrate({ seed: true });
  db.sqlite.prepare(
    `INSERT INTO recordings (id, user_id, plan_id, day_number, kind, mime_type, r2_key, status, created_at)
     VALUES (?, 'dev-dan', 'dev-dan-explain', 9, 'video', 'video/webm', ?, 'pending', 1)`,
  ).run(TAKE, KEY);
  bucket = new HeldBucket();
  workerEnv.DB = db.binding();
  workerEnv.RECORDINGS = bucket;
});

describe("saving a take that is tried again", () => {
  it("keeps the saved take's file when a second attempt ends after the first made the take ready", async () => {
    const before = usedBytes();
    const first = attempt([1, 2, 3, 4]);
    await vi.waitFor(() => expect(bucket.held).toHaveLength(1));
    const second = attempt([1, 2, 3, 4]);
    await vi.waitFor(() => expect(bucket.held).toHaveLength(2));

    bucket.finishNext();
    expect((await first).status).toBe(200);
    bucket.finishNext();
    const late = await second;

    expect(late.status).toBe(409);
    expect(await late.json()).toEqual({ error: "already_uploaded" });
    expect(takeStatus()).toBe("ready");
    expect(bucket.sizes.get(KEY)).toBe(4);
    expect(usedBytes()).toBe(before + 4);
  });

  it("still deletes the object of an attempt that fails before any attempt saved the take", async () => {
    bucket.hold = false;
    const answer = await attempt([1, 2, 3, 4], 5);
    expect(answer.status).toBe(400);
    expect(takeStatus()).toBe("pending");
    expect(bucket.sizes.has(KEY)).toBe(false);
  });
});
