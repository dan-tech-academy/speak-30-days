import { beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, unknown>));
const generateScript = vi.hoisted(() => vi.fn());
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));
vi.mock("@/lib/claude", () => ({ generateScript }));

import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { POST } from "./route";

const JOURNEY = "dev-dan-explain";
let db: SqliteD1;

function rewrite(dayNumber: number, body: unknown, session = "dev-session-dan") {
  const request = new Request(`http://localhost/api/journeys/${JOURNEY}/days/${dayNumber}/script?regenerate=1`, {
    method: "POST",
    headers: { cookie: `s30_session=${session}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return POST(request, { params: Promise.resolve({ id: JOURNEY, n: String(dayNumber) }) });
}

const day = (dayNumber: number) => db.sqlite.prepare("SELECT script, script_started_at FROM plan_days WHERE plan_id = ? AND day_number = ?")
  .get(JOURNEY, dayNumber) as { script: string | null; script_started_at: number | null };
const takeScripts = (dayNumber: number) => (db.sqlite.prepare("SELECT script FROM recordings WHERE plan_id = ? AND day_number = ? ORDER BY id")
  .all(JOURNEY, dayNumber) as Array<{ script: string | null }>).map((row) => row.script);

beforeEach(() => {
  db = new SqliteD1().migrate({ seed: true });
  workerEnv.DB = db.binding();
  workerEnv.ANTHROPIC_API_KEY = "sk-ant-test";
  generateScript.mockReset();
  generateScript.mockResolvedValue({ script: "A new script, written again." });
});

describe("rewriting a day's script", () => {
  it("replaces the script of a day with takes, and the takes keep the script they were recorded with", async () => {
    const old = day(8).script;
    expect(old).toBeTruthy();
    expect(takeScripts(8)).toEqual([null, null]);

    const answer = await rewrite(8, { base: old });

    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ script: "A new script, written again." });
    expect(day(8)).toEqual({ script: "A new script, written again.", script_started_at: null });
    expect(takeScripts(8)).toEqual([old, old]);
  });

  it("refuses a rewrite of a script that changed since the page showed it, and returns the newer one", async () => {
    const stored = day(8).script;
    const answer = await rewrite(8, { base: "The script this page showed an hour ago." });

    expect(answer.status).toBe(409);
    expect(await answer.json()).toEqual({ error: "script_changed", script: stored });
    expect(generateScript).not.toHaveBeenCalled();
    expect(day(8)).toEqual({ script: stored, script_started_at: null });
    expect(takeScripts(8)).toEqual([null, null]);
  });

  it("drops the new script when the script changed while Claude wrote, and releases the day", async () => {
    const old = day(9).script;
    generateScript.mockImplementation(async () => {
      db.sqlite.prepare("UPDATE plan_days SET script = 'Edited by hand on a phone.' WHERE plan_id = ? AND day_number = 9").run(JOURNEY);
      return { script: "A new script, written again." };
    });

    const answer = await rewrite(9, { base: old });

    expect(answer.status).toBe(409);
    expect(await answer.json()).toEqual({ error: "script_changed", script: "Edited by hand on a phone." });
    expect(day(9)).toEqual({ script: "Edited by hand on a phone.", script_started_at: null });
  });

  it("answers 409 script_in_progress while another rewrite of the same script runs", async () => {
    const old = day(9).script;
    db.sqlite.prepare("UPDATE plan_days SET script_started_at = ? WHERE plan_id = ? AND day_number = 9").run(Date.now(), JOURNEY);

    const answer = await rewrite(9, { base: old });

    expect(answer.status).toBe(409);
    expect(await answer.json()).toEqual({ error: "script_in_progress" });
    expect(generateScript).not.toHaveBeenCalled();
  });

  it("asks for the script it replaces", async () => {
    const answer = await rewrite(8, undefined);
    expect(answer.status).toBe(400);
    expect(await answer.json()).toEqual({ error: "invalid_request" });
    expect(generateScript).not.toHaveBeenCalled();
  });

  it("never touches another account's journey", async () => {
    const stored = day(8).script;
    const answer = await rewrite(8, { base: stored }, "dev-session-free");
    expect(answer.status).toBe(404);
    expect(await answer.json()).toEqual({ error: "journey_not_found" });
    expect(day(8).script).toBe(stored);
  });
});
