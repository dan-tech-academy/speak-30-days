import { beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, unknown>));
const claude = vi.hoisted(() => ({ reviewScript: vi.fn(), reviseScript: vi.fn(), generateScript: vi.fn() }));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));
vi.mock("@/lib/claude", () => claude);

import type { ScriptEditInput } from "@/lib/claude";
import { updatePersona } from "@/lib/persona-update";
import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { POST } from "./route";

const JOURNEY = "dev-dan-explain";
const REVIEW = { summary: "Your opening lands; the middle runs long.", suggestions: ["Cut the sentence about the conference schedule."] };
let db: SqliteD1;

/** What the review call sends Claude for this input, written by the real spec while the call itself is mocked. */
async function reviewText(input: ScriptEditInput): Promise<string> {
  const { reviewScriptSpec } = await vi.importActual<typeof import("@/lib/claude")>("@/lib/claude");
  return reviewScriptSpec(input).user;
}

function review(body: unknown, { session = "dev-session-dan", journey = JOURNEY, dayNumber = 9 } = {}) {
  const request = new Request(`http://localhost/api/journeys/${journey}/days/${dayNumber}/script/review`, {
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
  claude.reviewScript.mockResolvedValue(REVIEW);
});

describe("reviewing a saved script", () => {
  it("answers with the summary and suggestions, using one of the day's AI calls", async () => {
    const answer = await review({ base: script() });
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual(REVIEW);
    expect(aiCalls()).toBe(1);
    expect(claude.reviewScript).toHaveBeenCalledWith(expect.objectContaining({
      script: script(),
      language: "en",
      journey: { name: "Explain code on camera", focus: expect.any(String), speaking_style: [], speaking_style_other: "", take_seconds: 90 },
      day: expect.objectContaining({ day_number: 9, title: "The demo that broke in front of 40 developers" }),
      persona: expect.objectContaining({ display_name: "Dan" }),
    }), "dev-dan");
  });

  it("reviews in the journey's speaking style, a line of its input beside the focus", async () => {
    db.sqlite.prepare("UPDATE plans SET speaking_style = ?, speaking_style_other = ? WHERE id = ?").run('["direct","calm"]', "Like a podcast host", JOURNEY);
    expect((await review({ base: script() })).status).toBe(200);
    const [input] = claude.reviewScript.mock.calls[0] as [ScriptEditInput];
    expect(input.journey).toMatchObject({ speaking_style: ["calm", "direct"], speaking_style_other: "Like a podcast host" });
    expect(await reviewText(input)).toContain(
      "Focus: Explaining code on camera without sounding like a tutorial.\nSpeaking style: Calm and clear, Direct and concise, Like a podcast host\nTake length: 90 seconds",
    );
  });

  it("reviews a journey set up before the speaking style, or one whose style does not read, as having none", async () => {
    expect((await review({ base: script() })).status).toBe(200);
    db.sqlite.prepare("UPDATE plans SET speaking_style = 'calm' WHERE id = ?").run(JOURNEY);
    expect((await review({ base: script() })).status).toBe(200);
    expect(claude.reviewScript).toHaveBeenCalledTimes(2);
    for (const [input] of claude.reviewScript.mock.calls as Array<[ScriptEditInput]>) {
      expect(input.journey).toMatchObject({ speaking_style: [], speaking_style_other: "" });
      expect(await reviewText(input)).toContain("\nSpeaking style: none\n");
    }
  });

  it("gives the AI the speaker profile without the picks, whose words its audience and goals carry", async () => {
    await updatePersona(db.binding(), "dev-dan", {
      audience: { picks: ["social_media"], other: "", needs: "Short videos." },
      goal: { picks: ["teach"], other: "Tech videos" },
    }, 1);
    expect((await review({ base: script() })).status).toBe(200);
    const [{ persona }] = claude.reviewScript.mock.calls[0] as [{ persona: Record<string, unknown> }];
    expect(persona).toMatchObject({ display_name: "Dan", audience: "Social media viewers. Short videos.", goals: ["Teach and train", "Tech videos"] });
    for (const key of ["audience_picks", "audience_other", "audience_needs", "goal_picks", "goal_other"]) expect(persona).not.toHaveProperty(key);
  });

  it("passes on a review with no suggestions, for a script that is ready", async () => {
    claude.reviewScript.mockResolvedValue({ summary: "Ready to record.", suggestions: [] });
    const answer = await review({ base: script() });
    expect(await answer.json()).toEqual({ summary: "Ready to record.", suggestions: [] });
  });

  it("is for Pro: Free is refused before any call is counted or made", async () => {
    const answer = await review({ base: script(9, "dev-free-explain") }, { session: "dev-session-free", journey: "dev-free-explain" });
    expect([answer.status, await answer.json()]).toEqual([402, { error: "pro_required" }]);
    expect(aiCalls("dev-free")).toBe(0);
    expect(claude.reviewScript).not.toHaveBeenCalled();
  });

  it("never reads another account's journey", async () => {
    const answer = await review({ base: script() }, { session: "dev-session-free" });
    expect([answer.status, await answer.json()]).toEqual([404, { error: "journey_not_found" }]);
    expect(aiCalls("dev-free")).toBe(0);
    expect(claude.reviewScript).not.toHaveBeenCalled();
  });

  it("asks Pro again by the server's clock", async () => {
    const devNow = Date.parse("2026-11-29T18:48:00+07:00");
    db.sqlite.prepare("UPDATE users SET polar_pro_until = ? WHERE id = 'dev-dan'").run(devNow + 60_000);
    expect((await review({ base: script() })).status).toBe(200);
    db.sqlite.prepare("UPDATE users SET polar_pro_until = ? WHERE id = 'dev-dan'").run(devNow - 60_000);
    expect((await review({ base: script() })).status).toBe(402);
  });

  it("reviews only the script the page shows", async () => {
    const stale = await review({ base: "The script this page showed an hour ago." });
    expect([stale.status, await stale.json()]).toEqual([409, { error: "script_changed", script: script() }]);
    db.sqlite.prepare("UPDATE plan_days SET script_started_at = ? WHERE plan_id = ? AND day_number = 9").run(Date.now(), JOURNEY);
    const writing = await review({ base: script() });
    expect([writing.status, await writing.json()]).toEqual([409, { error: "script_in_progress" }]);
    const empty = await review({ base: "" }, { dayNumber: 10 });
    expect([empty.status, await empty.json()]).toEqual([409, { error: "script_changed", script: null }]);
    expect(aiCalls()).toBe(0);
    expect(claude.reviewScript).not.toHaveBeenCalled();
  });

  it("refuses a body without base and a day outside the journey", async () => {
    expect((await review({})).status).toBe(400);
    expect(await (await review({ base: "x" }, { dayNumber: 31 })).json()).toEqual({ error: "invalid_day" });
    expect(aiCalls()).toBe(0);
  });

  it("needs the speaker profile", async () => {
    db.sqlite.prepare("DELETE FROM personas WHERE user_id = 'dev-dan'").run();
    const answer = await review({ base: script() });
    expect([answer.status, await answer.json()]).toEqual([400, { error: "persona_required" }]);
    expect(aiCalls()).toBe(0);
  });

  it("answers 503 without a key, and 429 after the day's 40 AI calls", async () => {
    workerEnv.ANTHROPIC_API_KEY = undefined;
    const unavailable = await review({ base: script() });
    expect([unavailable.status, await unavailable.json()]).toEqual([503, { error: "ai_unavailable" }]);
    expect(aiCalls()).toBe(0);

    workerEnv.ANTHROPIC_API_KEY = "sk-ant-test";
    db.sqlite.prepare("INSERT INTO ai_usage (user_id, day, calls) VALUES ('dev-dan', '2026-11-29', 40)").run();
    const limited = await review({ base: script() });
    expect([limited.status, await limited.json()]).toEqual([429, { error: "ai_rate_limited" }]);
    expect(claude.reviewScript).not.toHaveBeenCalled();
  });

  it("answers 502 when Claude fails, and the call stays counted", async () => {
    claude.reviewScript.mockRejectedValue(new Error("Claude stopped with max_tokens"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const answer = await review({ base: script() });
    quiet.mockRestore();
    expect([answer.status, await answer.json()]).toEqual([502, { error: "ai_request_failed" }]);
    expect(aiCalls()).toBe(1);
  });
});
