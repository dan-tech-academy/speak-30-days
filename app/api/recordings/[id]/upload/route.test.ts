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

describe("who may record a take's day when it is uploaded", () => {
  /** Opens a pending slot directly, as `POST /api/recordings` did while the account could record the day. */
  const openSlot = (id: string, userId: string, planId: string, dayNumber: number) => db.sqlite.prepare(
    `INSERT INTO recordings (id, user_id, plan_id, day_number, kind, mime_type, r2_key, status, created_at)
     VALUES (?, ?, ?, ?, 'video', 'video/webm', ?, 'pending', 1)`,
  ).run(id, userId, planId, dayNumber, `users/${userId}/recordings/${id}.webm`);
  const upload = (id: string, session = "dev-session-dan") => PUT(new Request(`http://localhost/api/recordings/${id}/upload?duration_ms=88000`, {
    method: "PUT",
    headers: { cookie: `s30_session=${session}`, "content-length": "4", "content-type": "video/webm" },
    body: new Uint8Array([1, 2, 3, 4]),
  }), { params: Promise.resolve({ id }) });
  const recordedOn = (planId: string, dayNumber: number) => (db.sqlite.prepare(
    "SELECT completed_local_date AS date FROM plan_days WHERE plan_id = ? AND day_number = ?",
  ).get(planId, dayNumber) as { date: string | null }).date;

  beforeEach(() => {
    bucket.hold = false;
  });

  it("refuses a slot opened on Pro for a day that has not opened once Pro ended, and keeps it pending", async () => {
    openSlot("take-ahead", "dev-dan", "dev-dan-explain", 12);
    db.sqlite.prepare("UPDATE users SET polar_pro_until = ? WHERE id = 'dev-dan'").run(Date.parse("2026-11-28T18:48:00+07:00"));
    const before = usedBytes();

    const answer = await upload("take-ahead");

    expect(answer.status).toBe(403);
    expect(await answer.json()).toEqual({ error: "day_locked" });
    expect(db.sqlite.prepare("SELECT status FROM recordings WHERE id = 'take-ahead'").get()).toEqual({ status: "pending" });
    expect(recordedOn("dev-dan-explain", 12)).toBeNull();
    expect(bucket.sizes.size).toBe(0);
    expect(usedBytes()).toBe(before);
  });

  it("records the open day for Free", async () => {
    // The seeded Free account holds more than the Free quota; room lets the day rule answer.
    db.sqlite.prepare("UPDATE users SET storage_used_bytes = 0 WHERE id = 'dev-free'").run();
    openSlot("take-free", "dev-free", "dev-free-explain", 9);
    expect((await upload("take-free", "dev-session-free")).status).toBe(200);
    expect(recordedOn("dev-free-explain", 9)).toBe("2026-11-29");
  });

  it("finishes the journey with its last day left to record, even when that is not the last day number", async () => {
    db.sqlite.prepare("UPDATE plan_days SET completed_at = 1, completed_local_date = '2026-11-28' WHERE plan_id = 'dev-dan-explain' AND day_number > 9").run();
    expect((await upload(TAKE)).status).toBe(200);
    expect(recordedOn("dev-dan-explain", 9)).toBe("2026-11-29");
    expect(db.sqlite.prepare("SELECT status FROM plans WHERE id = 'dev-dan-explain'").get()).toEqual({ status: "finished" });
  });
});
