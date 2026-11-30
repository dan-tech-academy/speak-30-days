import { beforeAll, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({
  APP_ENV: "development",
  DEV_NOW: "2026-11-29T18:48:00+07:00",
} as Record<string, unknown>));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect ${path}`); } }));

import { SqliteD1 } from "./testing/sqlite-d1";
import { getUserFromRequest, type AppUser } from "./server";
import { listJourneys, loadComplete, loadShareCard } from "./journeys";
import { runReminders } from "./run-reminders";

// The seeded accounts of the long share card (ShareCardLong): Dan's "Pitch my side project", finished at
// 60 days on sixty@ and at 90 days on ninety@, every day recorded.
let db: SqliteD1;
const users: Record<string, AppUser> = {};

beforeAll(async () => {
  db = new SqliteD1().migrate({ seed: true });
  workerEnv.DB = db.binding();
  for (const name of ["sixty", "ninety"]) {
    const user = await getUserFromRequest(new Request("http://localhost/", { headers: { cookie: `s30_session=dev-session-${name}` } }));
    if (!user) throw new Error(`no session dev-session-${name}`);
    users[name] = user;
  }
});

describe("the seeded long journeys", () => {
  it("feed the long share card with the board's sample values", async () => {
    for (const [name, days, minutes] of [["sixty", 60, 63], ["ninety", 90, 94]] as const) {
      expect(await loadShareCard(users[name], `dev-${name}-pitch`)).toEqual({
        name: "Dan",
        journey: { id: `dev-${name}-pitch`, name: "Pitch my side project", days, take_seconds: 60, language: "en", status: "finished" },
        recorded_days: days,
        minutes,
        fillers_per_minute: { first: 3.6, last: 0.8 },
        confidence: { first: 3, last: 5 },
      });
    }
  });

  it("are each account's one journey, finished with one take a day", async () => {
    for (const [name, days] of [["sixty", 60], ["ninety", 90]] as const) {
      const list = await listJourneys(users[name]);
      expect(list.journeys).toMatchObject([{ id: `dev-${name}-pitch`, status: "finished", recorded_days: days, days }]);
      expect((await loadComplete(users[name], `dev-${name}-pitch`))?.takes).toBe(days);
    }
  });

  it("send no reminder, as their reminders are off and nothing is left to record", async () => {
    const sent: string[] = [];
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    await runReminders({
      DB: db.binding(),
      // The test double implements the one call the runner makes.
      EMAIL: { send: async (message: { to: string }) => { sent.push(message.to); } } as unknown as SendEmail,
      EMAIL_FROM: "",
      APP_URL: "https://app.example/",
      APP_ENV: "production",
    }, new Date("2026-11-29T20:00:00+07:00"));
    log.mockRestore();
    expect(sent.length).toBeGreaterThan(0);
    expect(sent).not.toContain("sixty@example.com");
    expect(sent).not.toContain("ninety@example.com");
  });
});
