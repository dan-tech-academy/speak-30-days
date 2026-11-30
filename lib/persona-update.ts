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
 * Writes the given fields into the user's stored speaker profile and leaves every other field, and the
 * text the profile was made from, as it is. One statement, so two saves at once cannot undo each other.
 * Returns false when the user has no profile yet: the first one is written by journey setup.
 */
export async function updatePersona(db: D1Database, userId: string, fields: PersonaUpdate, at: number): Promise<boolean> {
  const changed = FIELDS.filter((field) => fields[field] !== undefined);
  if (changed.length === 0) throw new TypeError("updatePersona needs at least one field to change");
  // The paths are the constants above; only the values are bound. The goals go in as a JSON array.
  const assignments = changed.map((field) => (field === "goals" ? `'${FIELD_PATHS[field]}', json(?)` : `'${FIELD_PATHS[field]}', ?`));
  const values = changed.map((field) => (field === "goals" ? JSON.stringify(fields.goals) : fields[field]));
  const result = await db.prepare(
    `UPDATE personas SET profile_json = json_set(profile_json, ${assignments.join(", ")}), updated_at = ? WHERE user_id = ?`,
  ).bind(...values, at, userId).run();
  return result.meta.changes > 0;
}
