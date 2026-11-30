import { beforeEach, describe, expect, it } from "vitest";
import { SqliteD1 } from "./testing/sqlite-d1";
import { parseProfileText } from "./onboarding-flow";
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
  it("changes only the fields it is given and keeps the rest of the profile", async () => {
    const before = stored("dev-dan");
    expect(before?.profile.display_name).toBe("Dan");

    expect(await updatePersona(db.binding(), "dev-dan", { display_name: "Daniel", goals: ["Product demos"] }, 1_800_000_000_000)).toBe(true);

    const after = stored("dev-dan");
    expect(after?.profile).toEqual({ ...before?.profile, display_name: "Daniel", goals: ["Product demos"] });
    expect(after?.updated_at).toBe(1_800_000_000_000);
  });

  it("writes the edited answers into the profile text, so a later setup's About shows them", async () => {
    const before = stored("dev-dan");
    await updatePersona(db.binding(), "dev-dan", { display_name: "Daniel", goals: ["Product demos"] }, 1);
    const after = stored("dev-dan");
    expect(after?.raw_text).toBe(before?.raw_text.replace("What should we call you?\nDan\n", "What should we call you?\nDaniel\n"));
    expect(parseProfileText(after?.raw_text ?? "")).toEqual({ ...parseProfileText(before?.raw_text ?? ""), name: "Daniel" });
  });

  it("writes the work and the audience as text, the work as the current work too, and the goals as a list", async () => {
    await updatePersona(db.binding(), "dev-dan", { profession: "Staff engineer", audience: "Junior developers" }, 1);
    await updatePersona(db.binding(), "dev-dan", { goals: ["Talks", "Videos, mostly"] }, 2);
    const after = stored("dev-dan");
    expect(after?.profile.profession).toBe("Staff engineer");
    expect(after?.profile.current_work).toBe("Staff engineer");
    expect(after?.profile.audience).toBe("Junior developers");
    expect(after?.profile.goals).toEqual(["Talks", "Videos, mostly"]);
    expect(parseProfileText(after?.raw_text ?? "")).toMatchObject({ name: "Dan", work: "Staff engineer", audience: "Junior developers" });
  });

  it("keeps the goals line and the other answers of the text as written", async () => {
    const text = [
      "What do you want to be on camera for?\nBuild a personal brand, Teach what I know",
      "What should we call you?\nDan",
      "What do you do, and what are you working on?\nSoftware engineer.",
      "Who are you talking to, and what do they need?\nDevelopers.",
      "A moment you remember\nThe demo broke.\nI told the story instead.",
    ].join("\n\n");
    db.sqlite.prepare("UPDATE personas SET raw_text = ? WHERE user_id = ?").run(text, "dev-dan");
    await updatePersona(db.binding(), "dev-dan", { audience: "Founders" }, 1);
    expect(stored("dev-dan")?.raw_text).toBe(text.replace("Developers.", "Founders"));
  });

  it("leaves a profile text that is not in setup's question-and-answer shape as it is", async () => {
    db.sqlite.prepare("UPDATE personas SET raw_text = ? WHERE user_id = ?").run("I am Dan, a software engineer who talks to developers.", "dev-dan");
    await updatePersona(db.binding(), "dev-dan", { display_name: "Daniel" }, 1);
    expect(stored("dev-dan")?.raw_text).toBe("I am Dan, a software engineer who talks to developers.");
    expect(stored("dev-dan")?.profile.display_name).toBe("Daniel");
  });

  it("keeps both of two saves made at once", async () => {
    await Promise.all([
      updatePersona(db.binding(), "dev-dan", { display_name: "Daniel" }, 1),
      updatePersona(db.binding(), "dev-dan", { audience: "Founders" }, 2),
    ]);
    const after = stored("dev-dan");
    expect(after?.profile).toMatchObject({ display_name: "Daniel", audience: "Founders" });
    expect(parseProfileText(after?.raw_text ?? "")).toMatchObject({ name: "Daniel", audience: "Founders" });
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
