import { beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "production" } as Record<string, unknown>));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { GET, POST } from "./route";

const url = (token: string) => `https://30speaks.app/api/reminders/unsubscribe?token=${token}`;
let db: SqliteD1;

const remindersOn = () => db.sqlite.prepare("SELECT email FROM users WHERE reminder_enabled = 1 ORDER BY email").all()
  .map((row) => row.email);

beforeEach(() => {
  db = new SqliteD1().migrate({ seed: true });
  db.sqlite.exec("UPDATE users SET reminder_enabled = 1, reminder_token = id || '-token'");
  workerEnv.DB = db.binding();
});

describe("the reminder's unsubscribe address", () => {
  it("turns off the reminders of the person it was sent to when a mail app posts to it", async () => {
    const everyone = remindersOn();
    const answer = await POST(new Request(url("dev-free-token"), { method: "POST", body: "List-Unsubscribe=One-Click" }));
    expect([answer.status, await answer.json()]).toEqual([200, { ok: true }]);
    expect(remindersOn()).toEqual(everyone.filter((email) => email !== "free@example.com"));
  });

  it("only leads to the page that asks first when it is opened as a link", () => {
    const everyone = remindersOn();
    const answer = GET(new Request(url("dev-free-token")));
    expect([answer.status, answer.headers.get("location")]).toEqual([302, "/unsubscribe?token=dev-free-token"]);
    expect(remindersOn()).toEqual(everyone);
  });
});
