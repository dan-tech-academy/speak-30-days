import { beforeEach, describe, expect, it, vi } from "vitest";

// 2026-11-29 in UTC, already the 30th in Ho Chi Minh City, where the account is.
const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:00:00Z" } as Record<string, unknown>));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { POST } from "./route";

let db: SqliteD1;

async function save(body: unknown, session = "dev-session-free") {
  const answer = await POST(new Request("http://localhost/api/preferences", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: `s30_session=${session}` },
    body: JSON.stringify(body),
  }));
  return [answer.status, await answer.json()];
}

const reminder = (email = "free@example.com") => ({
  ...db.sqlite.prepare("SELECT reminder_enabled, reminder_hour, reminder_set_date FROM users WHERE email = ?").get(email),
});

beforeEach(() => {
  db = new SqliteD1().migrate({ seed: true });
  workerEnv.DB = db.binding();
});

describe("POST /api/preferences", () => {
  it("notes the person's date when they change the reminder's time, so a stopped one starts again", async () => {
    expect(await save({ reminder_hour: 7 })).toEqual([200, { ok: true }]);
    expect(reminder()).toEqual({ reminder_enabled: 1, reminder_hour: 7, reminder_set_date: "2026-11-30" });
    expect(reminder("dan@example.com")).toEqual({ reminder_enabled: 1, reminder_hour: 20, reminder_set_date: null });
  });

  it("notes it when they turn the reminder on, not when they turn it off", async () => {
    expect(await save({ reminder_enabled: false })).toEqual([200, { ok: true }]);
    expect(reminder()).toEqual({ reminder_enabled: 0, reminder_hour: 20, reminder_set_date: null });
    expect(await save({ reminder_enabled: true })).toEqual([200, { ok: true }]);
    expect(reminder()).toEqual({ reminder_enabled: 1, reminder_hour: 20, reminder_set_date: "2026-11-30" });
  });

  it("refuses a wrong value and a stranger without changing anything", async () => {
    const before = reminder();
    expect(await save({ reminder_hour: 24 })).toEqual([400, { error: "invalid_reminder_hour" }]);
    expect(await save({ reminder_enabled: 1 })).toEqual([400, { error: "invalid_reminder_enabled" }]);
    expect(await save({})).toEqual([400, { error: "invalid_preferences" }]);
    expect(await save({ reminder_hour: 7 }, "someone-else")).toEqual([401, { error: "unauthorized" }]);
    expect(reminder()).toEqual(before);
  });
});
