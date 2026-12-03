import { beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, unknown>));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { POST } from "./route";

const NOW = Date.parse("2026-11-29T18:48:00+07:00");
const HOUR = 60 * 60 * 1000;
let db: SqliteD1;

function openTake(session = "dev-session-dan") {
  const request = new Request("http://localhost/api/recordings", {
    method: "POST",
    headers: { cookie: `s30_session=${session}`, "content-type": "application/json" },
    body: JSON.stringify({ plan_id: "dev-dan-explain", day_number: 9, kind: "video", mime_type: "video/webm", size_bytes: 4096 }),
  });
  return POST(request);
}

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
