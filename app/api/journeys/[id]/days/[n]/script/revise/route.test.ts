import { beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, unknown>));
const claude = vi.hoisted(() => ({ reviewScript: vi.fn(), reviseScript: vi.fn(), generateScript: vi.fn() }));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));
vi.mock("@/lib/claude", () => claude);

import type { ScriptEditInput } from "@/lib/claude";
import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { POST } from "./route";

const JOURNEY = "dev-dan-explain";
const PROPOSAL = "Two years ago my demo died in front of forty developers.\n\nHere is what I learned.";
let db: SqliteD1;

/** What the edit call sends Claude for this input and request, written by the real spec while the call itself is mocked. */
async function reviseText(input: ScriptEditInput, instruction: string): Promise<string> {
  const { reviseScriptSpec } = await vi.importActual<typeof import("@/lib/claude")>("@/lib/claude");
  return reviseScriptSpec(input, instruction).user;
}

function revise(body: unknown, { session = "dev-session-dan", journey = JOURNEY, dayNumber = 9 } = {}) {
  const request = new Request(`http://localhost/api/journeys/${journey}/days/${dayNumber}/script/revise`, {
    method: "POST",
    headers: { cookie: `s30_session=${session}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return POST(request, { params: Promise.resolve({ id: journey, n: String(dayNumber) }) });
}

const script = (dayNumber = 9, journey = JOURNEY) => (db.sqlite.prepare("SELECT script FROM plan_days WHERE plan_id = ? AND day_number = ?")
  .get(journey, dayNumber) as { script: string | null }).script;
const aiCalls = (userId = "dev-dan") => (db.sqlite.prepare("SELECT COALESCE(SUM(calls), 0) AS calls FROM ai_usage WHERE user_id = ?")
  .get(userId) as { calls: number }).calls;

beforeEach(() => {
  db = new SqliteD1().migrate({ seed: true });
  workerEnv.DB = db.binding();
  workerEnv.ANTHROPIC_API_KEY = "sk-ant-test";
  for (const call of Object.values(claude)) call.mockReset();
  claude.reviseScript.mockResolvedValue({ script: PROPOSAL });
});

describe("changing a saved script with AI", () => {
  it("answers with a proposal that nothing stores, using one of the day's AI calls", async () => {
    const saved = script();
    const answer = await revise({ instruction: "  Stronger opening  ", base: saved });
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ script: PROPOSAL });
    expect(claude.reviseScript).toHaveBeenCalledWith(expect.objectContaining({ script: saved, language: "en" }), "Stronger opening", "dev-dan");
    expect(script()).toBe(saved);
    expect(aiCalls()).toBe(1);
  });

  it("edits in the journey's speaking style, a line of its input beside the focus", async () => {
    db.sqlite.prepare("UPDATE plans SET speaking_style = ?, speaking_style_other = ? WHERE id = ?").run('["friendly"]', "Like a podcast host", JOURNEY);
    expect((await revise({ instruction: "Sound more like me", base: script() })).status).toBe(200);
    const [input, instruction] = claude.reviseScript.mock.calls[0] as [ScriptEditInput, string];
    expect(input.journey).toMatchObject({ speaking_style: ["friendly"], speaking_style_other: "Like a podcast host" });
    expect(await reviseText(input, instruction)).toContain(
      "Focus: Explaining code on camera without sounding like a tutorial.\nSpeaking style: Friendly, Like a podcast host\nTake length: 90 seconds",
    );
  });

  it("edits a journey set up before the speaking style as having none", async () => {
    expect((await revise({ instruction: "Shorter", base: script() })).status).toBe(200);
    const [input, instruction] = claude.reviseScript.mock.calls[0] as [ScriptEditInput, string];
    expect(input.journey).toMatchObject({ speaking_style: [], speaking_style_other: "" });
    expect(await reviseText(input, instruction)).toContain("\nSpeaking style: none\n");
  });

  it("is for Pro: Free is refused before any call is counted or made", async () => {
    const answer = await revise({ instruction: "Shorter", base: script(9, "dev-free-explain") }, { session: "dev-session-free", journey: "dev-free-explain" });
    expect([answer.status, await answer.json()]).toEqual([402, { error: "pro_required" }]);
    expect(aiCalls("dev-free")).toBe(0);
    expect(claude.reviseScript).not.toHaveBeenCalled();
  });

  it("never reads another account's journey", async () => {
    const answer = await revise({ instruction: "Shorter", base: script() }, { session: "dev-session-free" });
    expect([answer.status, await answer.json()]).toEqual([404, { error: "journey_not_found" }]);
    expect(claude.reviseScript).not.toHaveBeenCalled();
  });

  it("takes a request of up to 500 characters", async () => {
    for (const instruction of ["", "   ", "a".repeat(501)]) {
      const answer = await revise({ instruction, base: script() });
      expect([answer.status, await answer.json()]).toEqual([400, { error: "invalid_request" }]);
    }
    expect((await revise({ instruction: "a".repeat(500), base: script() })).status).toBe(200);
  });

  it("changes only the script the page shows", async () => {
    const stale = await revise({ instruction: "Shorter", base: "The script this page showed an hour ago." });
    expect([stale.status, await stale.json()]).toEqual([409, { error: "script_changed", script: script() }]);
    db.sqlite.prepare("UPDATE plan_days SET script_started_at = ? WHERE plan_id = ? AND day_number = 9").run(Date.now(), JOURNEY);
    const writing = await revise({ instruction: "Shorter", base: script() });
    expect([writing.status, await writing.json()]).toEqual([409, { error: "script_in_progress" }]);
    expect(aiCalls()).toBe(0);
  });

  it("answers 429 after the day's 40 AI calls, shared with every other AI call", async () => {
    db.sqlite.prepare("INSERT INTO ai_usage (user_id, day, calls) VALUES ('dev-dan', '2026-11-29', 40)").run();
    const answer = await revise({ instruction: "Shorter", base: script() });
    expect([answer.status, await answer.json()]).toEqual([429, { error: "ai_rate_limited" }]);
    expect(claude.reviseScript).not.toHaveBeenCalled();
  });

  it("answers 502 when Claude fails, and passes on the 503 Claude answers without a usable key", async () => {
    claude.reviseScript.mockRejectedValueOnce(new Error("Claude returned invalid revise_script data"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failed = await revise({ instruction: "Shorter", base: script() });
    quiet.mockRestore();
    expect([failed.status, await failed.json()]).toEqual([502, { error: "ai_request_failed" }]);

    claude.reviseScript.mockRejectedValueOnce(new Response(JSON.stringify({ error: "ai_unavailable" }), { status: 503 }));
    const unavailable = await revise({ instruction: "Shorter", base: script() });
    expect([unavailable.status, await unavailable.json()]).toEqual([503, { error: "ai_unavailable" }]);
  });
});
