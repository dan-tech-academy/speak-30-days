import { beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, unknown>));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import { loadSpeakerProfile } from "@/lib/journeys";
import { aboutAnswers, aboutChanges } from "@/lib/onboarding-flow";
import { MAX_PERSONA_CHARS } from "@/lib/persona";
import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { PATCH, PUT } from "./route";

let db: SqliteD1;

function send(method: "PATCH" | "PUT", body: unknown, session: string | null = "dev-session-dan") {
  const handler = method === "PATCH" ? PATCH : PUT;
  return handler(new Request("http://localhost/api/persona", {
    method,
    headers: { "content-type": "application/json", ...(session ? { cookie: `s30_session=${session}` } : {}) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  }));
}

const edit = (body: unknown, session?: string | null) => send("PATCH", body, session);
const create = (body: unknown, session?: string | null) => send("PUT", body, session);

type StoredRow = { raw_text: string; profile_json: string; updated_at: number };

const rowOf = (userId: string) =>
  db.sqlite.prepare("SELECT raw_text, profile_json, updated_at FROM personas WHERE user_id = ?").get(userId) as StoredRow | undefined;

const profileOf = (userId: string) => {
  const row = rowOf(userId);
  return row ? (JSON.parse(row.profile_json) as Record<string, unknown>) : null;
};

beforeEach(() => {
  db = new SqliteD1().migrate({ seed: true });
  workerEnv.DB = db.binding();
});

describe("PATCH /api/persona", () => {
  it("edits the signed-in person's profile and no one else's", async () => {
    const other = profileOf("dev-free");
    const answer = await edit({ display_name: "  Daniel ", profession: "Staff engineer" });
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ ok: true });
    expect(profileOf("dev-dan")).toMatchObject({ display_name: "Daniel", profession: "Staff engineer", current_work: "Staff engineer" });
    expect(profileOf("dev-free")).toEqual(other);
  });

  it("asks a signed-out visitor to sign in", async () => {
    const answer = await edit({ display_name: "Daniel" }, null);
    expect(answer.status).toBe(401);
    expect(profileOf("dev-dan")?.display_name).toBe("Dan");
  });

  it("answers a refusal with the part refused and why, and changes nothing", async () => {
    const before = rowOf("dev-dan");
    const refusals = [
      [{ display_name: "   " }, { field: "display_name", reason: "empty" }],
      [{ story: "A story.", audience: { picks: [], other: "", needs: "Founders" } }, { field: "audience", reason: "no_pick" }],
      [{ goal: { picks: ["teach"], other: "x".repeat(501) } }, { field: "goal.other", reason: "too_long" }],
    ] as const;
    for (const [body, refusal] of refusals) {
      const answer = await edit(body);
      expect(answer.status).toBe(400);
      expect(await answer.json()).toEqual({ error: "invalid_persona", ...refusal });
    }
    expect(rowOf("dev-dan")).toEqual(before);
  });

  it("refuses an unknown group, an older body, nothing to change and a body that is not JSON without naming a part", async () => {
    const before = rowOf("dev-dan");
    for (const body of [{ email: "dan@example.org" }, { audience: "Founders", goals: ["Talks"] }, {}, "not json"]) {
      const answer = await edit(body);
      expect(answer.status).toBe(400);
      expect(await answer.json()).toEqual({ error: "invalid_persona" });
    }
    expect(rowOf("dev-dan")).toEqual(before);
  });

  it("answers 404 to someone whose setup has not written a profile yet", async () => {
    db.sqlite.prepare("DELETE FROM personas WHERE user_id = 'dev-dan'").run();
    const answer = await edit({ display_name: "Daniel" });
    expect(answer.status).toBe(404);
    expect(await answer.json()).toEqual({ error: "persona_not_found" });
  });

  it("sends and saves only the work when a returning person's setup changes only the work, keeping what Me wrote byte for byte", async () => {
    // Me saves the picks, a story and what to improve first.
    expect((await edit({
      audience: { picks: ["social_media", "customers"], other: "Parents", needs: "Developers who want to grow online." },
      goal: { picks: ["personal_brand"], other: "Tech videos" },
      story: "The demo broke.\nI told the story instead.",
      improve: "Fillers before numbers",
    })).status).toBe(200);
    const before = rowOf("dev-dan");
    const stored = await loadSpeakerProfile("dev-dan");
    if (!before || !stored) throw new Error("Dan has no profile");

    // About shows what Me shows; the person changes only the work.
    const answers = aboutAnswers(stored);
    const work = "Staff engineer, building a reading app for kids.";
    const changes = aboutChanges(answers, { ...answers, work });
    expect(changes).toEqual({ profession: work });
    expect((await edit(changes)).status).toBe(200);

    const after = rowOf("dev-dan");
    expect(after?.profile_json).toBe(JSON.stringify({ ...JSON.parse(before.profile_json), profession: work, current_work: work }));
    expect(after?.raw_text).toBe(before.raw_text);
    expect(aboutChanges(answers, answers)).toBeNull();
  });
});

describe("PUT /api/persona", () => {
  const persona = {
    display_name: "Mai", detected_language: "en", profession: "Teacher", current_work: "I teach maths to teenagers.",
    expertise: ["Maths"], goals: ["Teach and train"], audience: "Students and their parents", stories: [], opinions: [],
    interests: [], communication_style: "Warm", speaking_improvements: [],
  };
  const about = { audience: { picks: ["students"], other: "Parents", needs: "Clear steps." }, goal: { picks: ["teach", "create_content"], other: "" } };
  const body = { raw_text: "What should we call you?\nMai", persona, about };

  beforeEach(() => {
    db.sqlite.prepare("DELETE FROM personas WHERE user_id = 'dev-dan'").run();
  });

  it("writes a first profile with the picks and the audience and goals derived from them", async () => {
    const answer = await create(body);
    expect(answer.status).toBe(200);
    const profile = {
      ...persona,
      goals: ["Create content", "Teach and train"],
      audience: "Students, Parents. Clear steps.",
      audience_picks: ["students"],
      audience_other: "Parents",
      audience_needs: "Clear steps.",
      goal_picks: ["create_content", "teach"],
      goal_other: "",
    };
    expect(await answer.json()).toEqual({ ok: true, persona: profile });
    expect(profileOf("dev-dan")).toEqual(profile);
    expect(rowOf("dev-dan")?.raw_text).toBe(body.raw_text);
  });

  it("answers 409 when a profile is stored and changes nothing", async () => {
    expect((await create(body)).status).toBe(200);
    const before = rowOf("dev-dan");
    const answer = await create({ ...body, persona: { ...persona, display_name: "Someone else" } });
    expect(answer.status).toBe(409);
    expect(await answer.json()).toEqual({ error: "persona_exists" });
    expect(rowOf("dev-dan")).toEqual(before);

    const seeded = rowOf("dev-free");
    expect((await create(body, "dev-session-free")).status).toBe(409);
    expect(rowOf("dev-free")).toEqual(seeded);
  });

  it("refuses About's groups as a save does, naming the part, and writes nothing", async () => {
    const answer = await create({ ...body, about: { ...about, audience: { picks: [], other: " ", needs: "Clear steps." } } });
    expect(answer.status).toBe(400);
    expect(await answer.json()).toEqual({ error: "invalid_persona", field: "audience", reason: "no_pick" });
    expect(rowOf("dev-dan")).toBeUndefined();
  });

  it("refuses an older body, a text over its limit and a profile too long to store, and writes nothing", async () => {
    for (const bad of [
      { raw_text: body.raw_text, persona },
      { ...body, raw_text: "x".repeat(MAX_PERSONA_CHARS + 1) },
      { ...body, persona: { ...persona, expertise: ["x".repeat(32_000)] } },
      "not json",
    ]) {
      const answer = await create(bad);
      expect(answer.status).toBe(400);
      expect(await answer.json()).toEqual({ error: "invalid_persona" });
    }
    expect(rowOf("dev-dan")).toBeUndefined();
  });

  it("asks a signed-out visitor to sign in", async () => {
    expect((await create(body, null)).status).toBe(401);
    expect(rowOf("dev-dan")).toBeUndefined();
  });
});
