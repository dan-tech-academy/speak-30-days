import { beforeEach, describe, expect, it } from "vitest";
import { SqliteD1 } from "./testing/sqlite-d1";
import { updatePersona } from "./persona-update";

let db: SqliteD1;

beforeEach(() => {
  db = new SqliteD1().migrate({ seed: true });
});

type StoredPersona = { raw_text: string; profile: Record<string, unknown>; updated_at: number };

function stored(userId: string): StoredPersona | null {
  const row = db.sqlite.prepare("SELECT raw_text, profile_json, updated_at FROM personas WHERE user_id = ?").get(userId) as
    | { raw_text: string; profile_json: string; updated_at: number }
    | undefined;
  return row ? { raw_text: row.raw_text, profile: JSON.parse(row.profile_json) as Record<string, unknown>, updated_at: row.updated_at } : null;
}

describe("updatePersona", () => {
  it("changes only the fields it is given and keeps the rest of the profile and its text", async () => {
    const before = stored("dev-dan");
    expect(before?.profile.display_name).toBe("Dan");

    expect(await updatePersona(db.binding(), "dev-dan", { display_name: "Daniel", goals: ["Product demos"] }, 1_800_000_000_000)).toBe(true);

    const after = stored("dev-dan");
    expect(after?.profile).toEqual({ ...before?.profile, display_name: "Daniel", goals: ["Product demos"] });
    expect(after?.raw_text).toBe(before?.raw_text);
    expect(after?.updated_at).toBe(1_800_000_000_000);
  });

  it("writes the work and the audience as text and the goals as a list", async () => {
    await updatePersona(db.binding(), "dev-dan", { profession: "Staff engineer", audience: "Junior developers" }, 1);
    await updatePersona(db.binding(), "dev-dan", { goals: ["Talks", "Videos, mostly"] }, 2);
    const profile = stored("dev-dan")?.profile;
    expect(profile?.profession).toBe("Staff engineer");
    expect(profile?.audience).toBe("Junior developers");
    expect(profile?.goals).toEqual(["Talks", "Videos, mostly"]);
    expect(profile?.current_work).toBe("Software engineer for 8 years, training to become a tech influencer.");
  });

  it("leaves other people's profiles alone", async () => {
    const other = stored("dev-free");
    await updatePersona(db.binding(), "dev-dan", { display_name: "Daniel" }, 1);
    expect(stored("dev-free")).toEqual(other);
  });

  it("answers false and writes nothing for someone without a profile", async () => {
    db.sqlite.prepare("DELETE FROM personas WHERE user_id = ?").run("dev-empty");
    expect(await updatePersona(db.binding(), "dev-empty", { display_name: "Mai" }, 1)).toBe(false);
    expect(stored("dev-empty")).toBeNull();
  });

  it("refuses a call with nothing to change", async () => {
    await expect(updatePersona(db.binding(), "dev-dan", {}, 1)).rejects.toThrow(TypeError);
  });
});
