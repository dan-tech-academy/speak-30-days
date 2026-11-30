import { beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, unknown>));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { PATCH } from "./route";

let db: SqliteD1;

function edit(body: unknown, session: string | null = "dev-session-dan") {
  return PATCH(new Request("http://localhost/api/persona", {
    method: "PATCH",
    headers: { "content-type": "application/json", ...(session ? { cookie: `s30_session=${session}` } : {}) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  }));
}

const profileOf = (userId: string) => {
  const row = db.sqlite.prepare("SELECT profile_json FROM personas WHERE user_id = ?").get(userId) as { profile_json: string } | undefined;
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

  it("refuses an empty field, an unknown field, nothing to change and a body that is not JSON", async () => {
    for (const body of [{ display_name: "   " }, { email: "dan@example.org" }, {}, "not json"]) {
      const answer = await edit(body);
      expect(answer.status).toBe(400);
      expect(await answer.json()).toEqual({ error: "invalid_persona" });
    }
    expect(profileOf("dev-dan")?.display_name).toBe("Dan");
  });

  it("answers 404 to someone whose setup has not written a profile yet", async () => {
    db.sqlite.prepare("DELETE FROM personas WHERE user_id = 'dev-dan'").run();
    const answer = await edit({ display_name: "Daniel" });
    expect(answer.status).toBe(404);
    expect(await answer.json()).toEqual({ error: "persona_not_found" });
  });
});
