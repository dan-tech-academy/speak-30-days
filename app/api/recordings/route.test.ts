import { beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, unknown>));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import { FREE_QUOTA_BYTES, PRO_QUOTA_BYTES } from "@/lib/billing/plans";
import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { POST } from "./route";

const NOW = Date.parse("2026-11-29T18:48:00+07:00");
const HOUR = 60 * 60 * 1000;
let db: SqliteD1;

function openTake({ session = "dev-session-dan", plan = "dev-dan-explain", day = 9 } = {}) {
  const request = new Request("http://localhost/api/recordings", {
    method: "POST",
    headers: { cookie: `s30_session=${session}`, "content-type": "application/json" },
    body: JSON.stringify({ plan_id: plan, day_number: day, kind: "video", mime_type: "video/webm", size_bytes: 4096 }),
  });
  return POST(request);
}

const free = { session: "dev-session-free", plan: "dev-free-explain" };
const proUntil = (until: number) => db.sqlite.prepare("UPDATE users SET polar_pro_until = ? WHERE id = 'dev-dan'").run(until);

/** Adds takes Dan opened at the given time, as pending slots. */
function addTakes(count: number, createdAt: number) {
  const insert = db.sqlite.prepare(
    `INSERT INTO recordings (id, user_id, plan_id, day_number, kind, mime_type, r2_key, status, created_at)
     VALUES (?, 'dev-dan', 'dev-dan-explain', 9, 'video', 'video/webm', ?, 'pending', ?)`,
  );
  for (let index = 0; index < count; index += 1) insert.run(`filler-${createdAt}-${index}`, `u/dev-dan/filler-${createdAt}-${index}.webm`, createdAt);
}

const takesSince = (since: number) =>
  (db.sqlite.prepare("SELECT COUNT(*) AS count FROM recordings WHERE user_id = 'dev-dan' AND created_at > ?").get(since) as { count: number }).count;

beforeEach(() => {
  db = new SqliteD1().migrate({ seed: true });
  workerEnv.DB = db.binding();
  workerEnv.DEV_NOW = "2026-11-29T18:48:00+07:00";
});

describe("opening a take", () => {
  it("opens it with no script of its own: it is recorded with its day's current script", async () => {
    const answer = await openTake();
    expect(answer.status).toBe(201);
    const { id } = await answer.json() as { id: string };
    expect(db.sqlite.prepare("SELECT script, status, created_at FROM recordings WHERE id = ?").get(id))
      .toEqual({ script: null, status: "pending", created_at: NOW });
  });

  it("refuses the take after 200 in the last 24 hours", async () => {
    addTakes(200 - takesSince(NOW - 24 * HOUR), NOW - HOUR);
    const answer = await openTake();
    expect(answer.status).toBe(429);
    expect(await answer.json()).toEqual({ error: "too_many_takes" });
  });

  it("does not count takes opened more than 24 hours ago", async () => {
    addTakes(300, NOW - 25 * HOUR);
    const answer = await openTake();
    expect(answer.status).toBe(201);
  });
});

describe("who may open a take", () => {
  // These cases are about which days open, so the seeded accounts get room under the Free quota.
  beforeEach(() => {
    db.sqlite.prepare("UPDATE users SET storage_used_bytes = 0 WHERE id IN ('dev-dan', 'dev-free')").run();
  });

  it("lets Pro open a take for a day that has not opened", async () => {
    expect((await openTake({ day: 12 })).status).toBe(201);
  });

  it("keeps Free to the open day", async () => {
    const locked = await openTake({ ...free, day: 12 });
    expect(locked.status).toBe(403);
    expect(await locked.json()).toEqual({ error: "day_locked" });
    expect((await openTake({ ...free, day: 9 })).status).toBe(201);
  });

  it("asks the server's clock whether Pro has ended", async () => {
    proUntil(NOW + HOUR);
    expect((await openTake({ day: 12 })).status).toBe(201);
    proUntil(NOW - 24 * HOUR);
    const locked = await openTake({ day: 12 });
    expect(locked.status).toBe(403);
    expect(await locked.json()).toEqual({ error: "day_locked" });
    expect((await openTake({ day: 9 })).status).toBe(201);
  });

  it("does not open the day after one recorded ahead once Pro ended", async () => {
    // Day 12 was recorded ahead on Sunday; Pro ended, and it is Monday.
    db.sqlite.prepare("UPDATE plan_days SET completed_at = ?, completed_local_date = '2026-11-29' WHERE plan_id = 'dev-dan-explain' AND day_number = 12").run(NOW);
    proUntil(NOW);
    workerEnv.DEV_NOW = "2026-11-30T18:48:00+07:00";
    const locked = await openTake({ day: 13 });
    expect(locked.status).toBe(403);
    expect(await locked.json()).toEqual({ error: "day_locked" });
    expect((await openTake({ day: 9 })).status).toBe(201);
  });
});

describe("storage", () => {
  const quotaOf = (id: string) => (db.sqlite.prepare("SELECT storage_quota_bytes AS quota FROM users WHERE id = ?").get(id) as { quota: number }).quota;

  it("lowers a Free account's old 1 GB quota to the Free quota and refuses a take past it", async () => {
    // The seeded Free account holds 265 MB of takes.
    db.sqlite.prepare("UPDATE users SET storage_quota_bytes = 1073741824 WHERE id = 'dev-free'").run();
    const full = await openTake({ ...free, day: 9 });
    expect(full.status).toBe(413);
    expect(await full.json()).toEqual({ error: "quota_exceeded" });
    expect(quotaOf("dev-free")).toBe(FREE_QUOTA_BYTES);
  });

  it("raises a Pro account's old 50 GB quota, so 60 GB of takes still leave room", async () => {
    db.sqlite.prepare("UPDATE users SET storage_quota_bytes = 53687091200, storage_used_bytes = 64424509440 WHERE id = 'dev-dan'").run();
    expect((await openTake()).status).toBe(201);
    expect(quotaOf("dev-dan")).toBe(PRO_QUOTA_BYTES);
  });
});
