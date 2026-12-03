import { beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, unknown>));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import { SqliteD1 } from "./testing/sqlite-d1";
import { saveDayScript } from "./script-edit";

const JOURNEY = { id: "dev-dan-explain" };
let db: SqliteD1;

const day = (dayNumber: number) => db.sqlite.prepare("SELECT script, script_started_at FROM plan_days WHERE plan_id = ? AND day_number = ?")
  .get(JOURNEY.id, dayNumber) as { script: string | null; script_started_at: number | null };
const takeScripts = (dayNumber: number) => (db.sqlite.prepare("SELECT script FROM recordings WHERE plan_id = ? AND day_number = ? ORDER BY id")
  .all(JOURNEY.id, dayNumber) as Array<{ script: string | null }>).map((row) => row.script);
const claim = (dayNumber: number, at: number) => db.sqlite.prepare("UPDATE plan_days SET script_started_at = ? WHERE plan_id = ? AND day_number = ?")
  .run(at, JOURNEY.id, dayNumber);
const save = (dayNumber: number, script: string, base: string | null) => saveDayScript(db.binding(), JOURNEY, dayNumber, script, base);

beforeEach(() => {
  db = new SqliteD1().migrate({ seed: true });
  workerEnv.DB = db.binding();
});

describe("saving a person's own edit of a script", () => {
  it("saves over the script the page started from, and the day's takes keep the text they were recorded with", async () => {
    const old = day(8).script!;
    expect(await save(8, "My own words.", old)).toEqual({ ok: true, script: "My own words." });
    expect(day(8).script).toBe("My own words.");
    expect(takeScripts(8)).toEqual([old, old]);
  });

  it("refuses a script that changed since the page showed it, with the newer text", async () => {
    const stored = day(8).script;
    expect(await save(8, "My own words.", "The script this page showed an hour ago.")).toEqual({ ok: false, error: "script_changed", script: stored });
    expect(day(8).script).toBe(stored);
  });

  it("waits for a script being written, and saves once its claim is abandoned", async () => {
    const old = day(9).script!;
    claim(9, Date.now());
    expect(await save(9, "My own words.", old)).toEqual({ ok: false, error: "script_in_progress" });
    claim(9, Date.now() - 61_000);
    expect(await save(9, "My own words.", old)).toEqual({ ok: true, script: "My own words." });
  });

  it("saves onto a day that has no script yet, and refuses that save once the day has one", async () => {
    expect(day(10).script).toBeNull();
    expect(await save(10, "Written before the AI wrote anything.", null)).toEqual({ ok: true, script: "Written before the AI wrote anything." });
    const stored = day(8).script;
    expect(await save(8, "My own words.", null)).toEqual({ ok: false, error: "script_changed", script: stored });
  });

  it("compares the base byte for byte, so a stored script with Windows line breaks saves when the page echoes it", async () => {
    db.sqlite.prepare("UPDATE plan_days SET script = ? WHERE plan_id = ? AND day_number = 9").run("Line one.\r\nLine two.", JOURNEY.id);
    expect(await save(9, "Line one.\nLine two, better.", "Line one.\nLine two.")).toMatchObject({ ok: false, error: "script_changed" });
    expect(await save(9, "Line one.\nLine two, better.", "Line one.\r\nLine two.")).toEqual({ ok: true, script: "Line one.\nLine two, better." });
  });

  it("answers day_not_found for a day the journey does not have", async () => {
    expect(await save(31, "My own words.", null)).toEqual({ ok: false, error: "day_not_found" });
  });
});
