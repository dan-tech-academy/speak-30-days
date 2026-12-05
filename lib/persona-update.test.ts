import { beforeEach, describe, expect, it } from "vitest";
import { SqliteD1 } from "./testing/sqlite-d1";
import { profileKeys, updatePersona } from "./persona-update";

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

describe("profileKeys", () => {
  it("names only the keys of the groups given, with the keys derived from them", () => {
    expect(profileKeys({ profession: "Staff engineer" })).toEqual({ profession: "Staff engineer", current_work: "Staff engineer" });
    expect(profileKeys({ goal: { picks: [], other: "Tech videos" } })).toEqual({ goal_picks: [], goal_other: "Tech videos", goals: ["Tech videos"] });
    expect(profileKeys({ display_name: "Daniel", improve: "" })).toEqual({ display_name: "Daniel", speaking_improvements: [] });
  });
});

describe("updatePersona", () => {
  it("saves the work as the profession and the current work, and leaves the audience, the goals, the lists and the profile text as they were", async () => {
    const before = stored("dev-dan");
    expect(before?.profile.audience).toBe("Developers who build in public");

    expect(await updatePersona(db.binding(), "dev-dan", { profession: "Staff engineer" }, 1_800_000_000_000)).toBe(true);

    const after = stored("dev-dan");
    expect(after?.profile).toEqual({ ...before?.profile, profession: "Staff engineer", current_work: "Staff engineer" });
    expect(after?.raw_text).toBe(before?.raw_text);
    expect(after?.updated_at).toBe(1_800_000_000_000);
  });

  it("writes the audience picks in the order they are shown, their Other, the needs, and the audience the AI reads", async () => {
    const before = stored("dev-dan");
    await updatePersona(db.binding(), "dev-dan", { audience: { picks: ["customers", "social_media"], other: "Parents", needs: "Short, honest videos." } }, 1);
    expect(stored("dev-dan")?.profile).toEqual({
      ...before?.profile,
      audience_picks: ["social_media", "customers"],
      audience_other: "Parents",
      audience_needs: "Short, honest videos.",
      audience: "Social media viewers, Customers, Parents. Short, honest videos.",
    });
  });

  it("writes the goal picks in the order they are shown, their Other, and the goals the AI reads", async () => {
    const before = stored("dev-dan");
    await updatePersona(db.binding(), "dev-dan", { goal: { picks: ["teach", "personal_brand"], other: "Tech videos" } }, 1);
    expect(stored("dev-dan")?.profile).toEqual({
      ...before?.profile,
      goal_picks: ["personal_brand", "teach"],
      goal_other: "Tech videos",
      goals: ["Build a personal brand", "Teach and train", "Tech videos"],
    });
  });

  it("saves the story, the belief and what to improve as lists, an item per line without the blank ones", async () => {
    await updatePersona(db.binding(), "dev-dan", { story: "The demo broke.\n\n  I told the story instead.  ", belief: "", improve: "Fillers\r\nPace" }, 1);
    expect(stored("dev-dan")?.profile).toMatchObject({
      stories: ["The demo broke.", "I told the story instead."],
      opinions: [],
      speaking_improvements: ["Fillers", "Pace"],
    });
  });

  it("keeps both of two saves of different groups made at once", async () => {
    await Promise.all([
      updatePersona(db.binding(), "dev-dan", { display_name: "Daniel" }, 1),
      updatePersona(db.binding(), "dev-dan", { goal: { picks: ["pitch"], other: "" } }, 2),
    ]);
    expect(stored("dev-dan")?.profile).toMatchObject({ display_name: "Daniel", goal_picks: ["pitch"], goals: ["Pitch to customers and investors"] });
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

  it("starts a stored profile that is not a JSON object again from the groups saved", async () => {
    for (const unreadable of ["{not json", "null", "[]", "\"text\""]) {
      db.sqlite.prepare("UPDATE personas SET profile_json = ? WHERE user_id = ?").run(unreadable, "dev-dan");
      expect(await updatePersona(db.binding(), "dev-dan", { display_name: "Daniel" }, 1)).toBe(true);
      expect(stored("dev-dan")?.profile).toEqual({ display_name: "Daniel" });
    }
  });

  it("refuses a call with nothing to change", async () => {
    await expect(updatePersona(db.binding(), "dev-dan", {}, 1)).rejects.toThrow(TypeError);
  });
});
