import { withProfileAnswers, type AboutAnswers, type AboutKey } from "./onboarding-flow";
import type { PersonaUpdate } from "./schemas";

/** Where each field that PATCH /api/persona changes lives in the stored speaker profile (personas.profile_json). */
const FIELD_PATHS: Record<keyof PersonaUpdate, string> = {
  display_name: "$.display_name",
  profession: "$.profession",
  audience: "$.audience",
  goals: "$.goals",
};

const FIELDS = Object.keys(FIELD_PATHS) as Array<keyof PersonaUpdate>;

/**
 * The answer of setup's About step that each field stands for. The profile text keeps these answers,
 * and About shows them when a later setup asks again, so an edit must reach the text too. The goals
 * of the text are the Goal step's picks, which a later setup asks for again, so they stay as written.
 */
const ANSWER_OF: Partial<Record<keyof PersonaUpdate, AboutKey>> = {
  display_name: "name",
  profession: "work",
  audience: "audience",
};

/** Tries before giving up when other saves keep changing the profile between the read and the write. */
const ATTEMPTS = 3;

/**
 * Writes the given fields into the user's stored speaker profile, and the matching answers into the
 * text the profile was made from, leaving every other field and answer as it is. A new Work also
 * becomes the profile's current work, which every script prompt reads with the profession; otherwise
 * new scripts would keep describing the old job. The text is written only if it is still the text
 * that was read, so two saves at once cannot undo each other. Returns false when the user has no
 * profile yet: the first one is written by journey setup.
 */
export async function updatePersona(db: D1Database, userId: string, fields: PersonaUpdate, at: number): Promise<boolean> {
  const changed = FIELDS.filter((field) => fields[field] !== undefined);
  if (changed.length === 0) throw new TypeError("updatePersona needs at least one field to change");
  // The paths are the constants above; only the values are bound. The goals go in as a JSON array.
  const assignments = changed.map((field) => (field === "goals" ? `'${FIELD_PATHS[field]}', json(?)` : `'${FIELD_PATHS[field]}', ?`));
  const values: unknown[] = changed.map((field) => (field === "goals" ? JSON.stringify(fields.goals) : fields[field]));
  if (fields.profession !== undefined) {
    assignments.push("'$.current_work', ?");
    values.push(fields.profession);
  }
  const answers: Partial<AboutAnswers> = {};
  for (const field of changed) {
    const key = ANSWER_OF[field];
    const value = fields[field];
    if (key && typeof value === "string") answers[key] = value;
  }

  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const row = await db.prepare("SELECT raw_text FROM personas WHERE user_id = ?").bind(userId).first<{ raw_text: string }>();
    if (!row) return false;
    const result = await db.prepare(
      `UPDATE personas SET profile_json = json_set(profile_json, ${assignments.join(", ")}), raw_text = ?, updated_at = ?
       WHERE user_id = ? AND raw_text = ?`,
    ).bind(...values, withProfileAnswers(row.raw_text, answers), at, userId, row.raw_text).run();
    if (result.meta.changes > 0) return true;
  }
  throw new Error("The speaker profile kept changing while it was being updated");
}
