import { beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, unknown>));
const generateScript = vi.hoisted(() => vi.fn());
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));
vi.mock("@/lib/claude", () => ({ generateScript }));

import { updatePersona } from "@/lib/persona-update";
import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { PATCH, POST } from "./route";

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

function save(dayNumber: number | string, body: unknown, { session = "dev-session-dan", journey = JOURNEY } = {}) {
  const request = new Request(`http://localhost/api/journeys/${journey}/days/${dayNumber}/script`, {
    method: "PATCH",
    headers: { ...(session ? { cookie: `s30_session=${session}` } : {}), "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return PATCH(request, { params: Promise.resolve({ id: journey, n: String(dayNumber) }) });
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

  it("gives the AI the speaker profile without the picks, whose words its audience and goals carry", async () => {
    await updatePersona(db.binding(), "dev-dan", {
      audience: { picks: ["social_media"], other: "", needs: "Short videos." },
      goal: { picks: ["teach"], other: "Tech videos" },
    }, 1);
    expect((await rewrite(8, { base: day(8).script })).status).toBe(200);
    const [persona] = generateScript.mock.calls[0] as [Record<string, unknown>];
    expect(persona).toMatchObject({ display_name: "Dan", audience: "Social media viewers. Short videos.", goals: ["Teach and train", "Tech videos"] });
    for (const key of ["audience_picks", "audience_other", "audience_needs", "goal_picks", "goal_other"]) expect(persona).not.toHaveProperty(key);
  });

  it("writes the script in the journey's speaking style, a line of its input beside the focus", async () => {
    db.sqlite.prepare("UPDATE plans SET speaking_style = ?, speaking_style_other = '' WHERE id = ?").run('["storytelling","humorous"]', JOURNEY);
    expect((await rewrite(8, { base: day(8).script })).status).toBe(200);
    const [persona, language, journey, scriptDay, previous] = generateScript.mock.calls[0];
    expect(journey).toMatchObject({ speaking_style: ["humorous", "storytelling"], speaking_style_other: "" });
    const { scriptSpec } = await vi.importActual<typeof import("@/lib/claude")>("@/lib/claude");
    expect(scriptSpec(persona, language, journey, scriptDay, previous).user).toContain(
      "Focus: Explaining code on camera without sounding like a tutorial.\nSpeaking style: Humorous, Storytelling\nTake length: 90 seconds",
    );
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

describe("saving a script by hand", () => {
  it("saves the edit, normalised, and answers with the text the page sends as its next base", async () => {
    const old = day(8).script;
    const answer = await save(8, { script: "  My opening.\r\n\r\nMy closing line.  ", base: old });
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ script: "My opening.\n\nMy closing line." });
    expect(day(8).script).toBe("My opening.\n\nMy closing line.");
    expect(takeScripts(8)).toEqual([old, old]);
  });

  it("refuses a stale edit with the newer text, then saves the draft over it when asked", async () => {
    const stored = day(8).script;
    const refused = await save(8, { script: "My draft.", base: "The script this page showed an hour ago." });
    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({ error: "script_changed", script: stored });

    const saved = await save(8, { script: "My draft.", base: stored });
    expect(saved.status).toBe(200);
    expect(day(8).script).toBe("My draft.");
  });

  it("waits while the script is being written", async () => {
    db.sqlite.prepare("UPDATE plan_days SET script_started_at = ? WHERE plan_id = ? AND day_number = 9").run(Date.now(), JOURNEY);
    const answer = await save(9, { script: "My draft.", base: day(9).script });
    expect(answer.status).toBe(409);
    expect(await answer.json()).toEqual({ error: "script_in_progress" });
  });

  it("saves onto a day with no script yet, on Free too", async () => {
    const answer = await save(10, { script: "Written before the AI.", base: null }, { session: "dev-session-free", journey: "dev-free-explain" });
    expect(answer.status).toBe(200);
    expect(db.sqlite.prepare("SELECT script FROM plan_days WHERE plan_id = 'dev-free-explain' AND day_number = 10").get())
      .toEqual({ script: "Written before the AI." });
  });

  it("refuses an empty script, one over the limit and a body without base", async () => {
    const base = day(8).script;
    for (const body of [{ script: " \n ", base }, { script: "a".repeat(6001), base }, { script: "My draft." }]) {
      const answer = await save(8, body);
      expect(answer.status).toBe(400);
      expect(await answer.json()).toEqual({ error: "invalid_script" });
    }
    expect(day(8).script).toBe(base);
  });

  it("answers for a day the journey does not have", async () => {
    const outside = await save(31, { script: "My draft.", base: null });
    expect([outside.status, await outside.json()]).toEqual([400, { error: "invalid_day" }]);
    db.sqlite.prepare("DELETE FROM plan_days WHERE plan_id = ? AND day_number = 20").run(JOURNEY);
    const missing = await save(20, { script: "My draft.", base: null });
    expect([missing.status, await missing.json()]).toEqual([404, { error: "day_not_found" }]);
  });

  it("asks who is saving, and never writes another account's journey", async () => {
    const stored = day(8).script;
    const anonymous = await save(8, { script: "My draft.", base: stored }, { session: "" });
    expect(anonymous.status).toBe(401);
    const other = await save(8, { script: "My draft.", base: stored }, { session: "dev-session-free" });
    expect([other.status, await other.json()]).toEqual([404, { error: "journey_not_found" }]);
    expect(day(8).script).toBe(stored);
    expect(takeScripts(8)).toEqual([null, null]);
  });
});
