import { beforeEach, describe, expect, it, vi } from "vitest";
import type { JourneyRequest } from "./claude";

const workerEnv = vi.hoisted(() => ({
  APP_ENV: "development",
  DEV_NOW: "2026-11-29T18:48:00+07:00",
  ANTHROPIC_API_KEY: "sk-ant-test",
} as Record<string, unknown>));
const generateJourney = vi.hoisted(() => vi.fn());
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));
vi.mock("./claude", () => ({ generateJourney }));

import { SqliteD1 } from "./testing/sqlite-d1";
import { getUserFromRequest, type AppUser } from "./server";
import { createJourney } from "./journey-create";

let db: SqliteD1;

// The keys of the speaker profile that hold the picks and their texts.
const PICK_KEYS = ["audience_picks", "audience_other", "audience_needs", "goal_picks", "goal_other"];

function outline(request: JourneyRequest) {
  const weeks = Math.floor(request.days / 7);
  return {
    name: "Pitch to investors",
    weeks: Array.from({ length: weeks }, (_, index) => ({ title: `Week title ${index + 1}` })),
    days: Array.from({ length: request.days }, (_, index) => ({ day_number: index + 1, title: `Topic ${index + 1}`, goal: `Skill ${index + 1}.` })),
  };
}

async function signIn(token: string): Promise<AppUser> {
  const user = await getUserFromRequest(new Request("http://localhost/", { headers: { cookie: `s30_session=${token}` } }));
  if (!user) throw new Error(`no session ${token}`);
  return user;
}

const options = {
  goals: ["speak_up_in_meetings" as const], days: 60 as const, take_seconds: 120 as const, language: "en", focus: "Short pitches.",
  speaking_style: [], speaking_style_other: "",
};
const scalar = (sql: string, ...params: Array<string | number>) =>
  Object.values(db.sqlite.prepare(sql).get(...params) as Record<string, unknown>)[0];

beforeEach(() => {
  db = new SqliteD1().migrate({ seed: true });
  workerEnv.DB = db.binding();
  workerEnv.ANTHROPIC_API_KEY = "sk-ant-test";
  generateJourney.mockReset();
  generateJourney.mockImplementation(async (_persona: unknown, request: JourneyRequest) => outline(request));
});

describe("starting a journey", () => {
  it("stores the AI's name, weeks and days and starts today in the person's time zone", async () => {
    const dan = await signIn("dev-session-dan");
    const result = await createJourney(dan, { ...options, reminder_enabled: false, reminder_hour: 7, timezone: "Asia/Ho_Chi_Minh" });
    if (!result.ok) throw new Error(result.error);
    expect(result.journey).toMatchObject({ name: "Pitch to investors", start_date: "2026-11-29", days: 60, take_seconds: 120, language: "en" });
    expect(result.journey.weeks.at(-1)).toEqual({ week_number: 8, first_day: 50, last_day: 60, title: "Week title 8" });
    expect(generateJourney).toHaveBeenCalledWith(expect.objectContaining({ display_name: "Dan" }), {
      goals: ["speak_up_in_meetings"], focus: "Short pitches.", speaking_style: [], speaking_style_other: "", language: "en", days: 60, take_seconds: 120,
    }, "dev-dan");
    const id = result.journey.id;
    expect(db.sqlite.prepare(
      "SELECT name, goals, days, take_seconds, focus, speaking_style, speaking_style_other, status FROM plans WHERE id = ?",
    ).get(id)).toEqual({
      name: "Pitch to investors", goals: '["speak_up_in_meetings"]', days: 60, take_seconds: 120, focus: "Short pitches.",
      speaking_style: "[]", speaking_style_other: "", status: "active",
    });
    expect(scalar("SELECT COUNT(*) FROM plan_days WHERE plan_id = ?", id)).toBe(60);
    expect(db.sqlite.prepare("SELECT week_number, week_title, title, goal FROM plan_days WHERE plan_id = ? AND day_number = 60").get(id))
      .toEqual({ week_number: 8, week_title: "Week title 8", title: "Topic 60", goal: "Skill 60." });
    expect(db.sqlite.prepare("SELECT reminder_enabled, reminder_hour FROM users WHERE id = 'dev-dan'").get()).toEqual({ reminder_enabled: 0, reminder_hour: 7 });
  });

  it("keeps the speaking style on the journey and writes the outline in it", async () => {
    const dan = await signIn("dev-session-dan");
    const style = { speaking_style: ["friendly" as const, "storytelling" as const], speaking_style_other: "Like a late-night host" };
    const result = await createJourney(dan, { ...options, ...style });
    if (!result.ok) throw new Error(result.error);
    expect(generateJourney).toHaveBeenCalledWith(expect.anything(), expect.objectContaining(style), "dev-dan");
    expect(db.sqlite.prepare("SELECT speaking_style, speaking_style_other FROM plans WHERE id = ?").get(result.journey.id)).toEqual({
      speaking_style: '["friendly","storytelling"]', speaking_style_other: "Like a late-night host",
    });
  });

  it("reads a journey set up before the speaking style as having none", () => {
    expect(db.sqlite.prepare("SELECT speaking_style, speaking_style_other FROM plans WHERE id = 'dev-dan-explain'").get()).toEqual({
      speaking_style: "[]", speaking_style_other: "",
    });
  });

  it("gives the AI the speaker profile without the picks, whose words its audience and goals carry", async () => {
    const profile = await signIn("dev-session-profile");
    expect(await createJourney(profile, options)).toMatchObject({ ok: true });
    const [persona] = generateJourney.mock.calls[0] as [Record<string, unknown>];
    expect(persona).toMatchObject({
      audience: "Social media viewers, Customers. Developers who want to grow online, and parents of young readers.",
      goals: ["Build a personal brand", "Create content"],
    });
    for (const key of PICK_KEYS) expect(persona).not.toHaveProperty(key);
  });

  it("refuses a second running journey on Free before asking the AI", async () => {
    const free = await signIn("dev-session-free");
    expect(await createJourney(free, options)).toEqual({ ok: false, status: 402, error: "journey_limit" });
    expect(generateJourney).not.toHaveBeenCalled();
  });

  it("lets Free start a journey once the running one is gone", async () => {
    db.sqlite.prepare("UPDATE plans SET status = 'finished' WHERE user_id = 'dev-free'").run();
    const free = await signIn("dev-session-free");
    expect(await createJourney(free, options)).toMatchObject({ ok: true });
  });

  it("keeps the Free limit when two journeys are started at the same time", async () => {
    db.sqlite.prepare("UPDATE plans SET status = 'finished' WHERE user_id = 'dev-free'").run();
    const free = await signIn("dev-session-free");
    generateJourney.mockImplementation(async (_persona: unknown, request: JourneyRequest) => {
      db.sqlite.prepare(
        `INSERT INTO plans(id, user_id, name, language, start_date, status, created_at) VALUES('raced', 'dev-free', 'Other', 'en', '2026-11-29', 'active', 1)`,
      ).run();
      return outline(request);
    });
    expect(await createJourney(free, options)).toEqual({ ok: false, status: 402, error: "journey_limit" });
    expect(scalar("SELECT COUNT(*) FROM plans WHERE user_id = 'dev-free' AND status = 'active'")).toBe(1);
    expect(scalar("SELECT COUNT(*) FROM plan_days d JOIN plans p ON p.id = d.plan_id WHERE p.user_id = 'dev-free' AND p.status = 'active'")).toBe(0);
  });

  it("returns the journey already written when the same request comes again", async () => {
    const dan = await signIn("dev-session-dan");
    const key = "6f9c0c3e-8f5a-4c3b-9a7e-2d1f4b6a8c90";
    const first = await createJourney(dan, { ...options, request_id: key });
    expect(first).toMatchObject({ ok: true });
    // The person may now be on Free's limit or past it; the repeated request still gets its journey.
    const again = await createJourney(dan, { ...options, request_id: key });
    expect(again).toEqual(first);
    expect(generateJourney).toHaveBeenCalledTimes(1);
    expect(scalar("SELECT COUNT(*) FROM plans WHERE user_id = 'dev-dan' AND request_id = ?", key)).toBe(1);
  });

  it("returns the other request's journey when the same request finishes first", async () => {
    db.sqlite.prepare("UPDATE plans SET status = 'finished' WHERE user_id = 'dev-free'").run();
    const free = await signIn("dev-session-free");
    const key = "0b8e7d6c-5a4f-4e3d-8c2b-1a0f9e8d7c6b";
    generateJourney.mockImplementation(async (_persona: unknown, request: JourneyRequest) => {
      // The reloaded page's request stores the journey while this one waits for the AI
      db.sqlite.prepare(
        `INSERT INTO plans(id, user_id, name, days, take_seconds, language, start_date, status, created_at, request_id)
         VALUES('first-write', 'dev-free', 'Pitch to investors', 60, 120, 'en', '2026-11-29', 'active', 1, ?)`,
      ).run(key);
      return outline(request);
    });
    const result = await createJourney(free, { ...options, request_id: key });
    expect(result).toMatchObject({ ok: true, journey: { id: "first-write", name: "Pitch to investors", days: 60 } });
    expect(scalar("SELECT COUNT(*) FROM plans WHERE user_id = 'dev-free' AND status = 'active'")).toBe(1);
  });

  it("needs a speaker profile, a real time zone and the AI", async () => {
    db.sqlite.prepare("DELETE FROM personas WHERE user_id = 'dev-empty'").run();
    const empty = await signIn("dev-session-empty");
    expect(await createJourney(empty, options)).toEqual({ ok: false, status: 400, error: "persona_required" });
    const dan = await signIn("dev-session-dan");
    expect(await createJourney(dan, { ...options, timezone: "Mars/Olympus" })).toEqual({ ok: false, status: 400, error: "invalid_timezone" });
    workerEnv.ANTHROPIC_API_KEY = "";
    expect(await createJourney(dan, options)).toEqual({ ok: false, status: 503, error: "ai_unavailable" });
  });

  it("reports a failed AI call and stores nothing", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    generateJourney.mockRejectedValue(new Error("overloaded"));
    const dan = await signIn("dev-session-dan");
    const before = scalar("SELECT COUNT(*) FROM plans WHERE user_id = 'dev-dan'");
    expect(await createJourney(dan, options)).toEqual({ ok: false, status: 502, error: "ai_request_failed" });
    expect(scalar("SELECT COUNT(*) FROM plans WHERE user_id = 'dev-dan'")).toBe(before);
    error.mockRestore();
  });
});
