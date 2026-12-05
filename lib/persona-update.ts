import { JOURNEY_GOAL_KEYS } from "./journey-rules";
import { AUDIENCE_KEYS, derivedAudience, derivedGoals, knownKeys, profileLines, type ProfileUpdate } from "./profile-rules";

/** A value of the stored speaker profile (personas.profile_json) that a save writes. */
type StoredValue = string | string[];

/**
 * The keys of the stored speaker profile that the groups of a save write, with their values. A Work is the
 * profile's current work too, which Me shows and every script prompt reads with the profession. The audience
 * and goal groups write their picks (once each, in the order shown) and texts, and the `audience` and `goals`
 * the AI reads, derived from them; a save without the group leaves those as they are. The story, the belief
 * and what to improve are stored as lists, an item per line of the text.
 */
export function profileKeys(update: ProfileUpdate): Record<string, StoredValue> {
  const { audience, goal } = update;
  const keys: Record<string, StoredValue> = {};
  if (update.display_name !== undefined) keys.display_name = update.display_name;
  if (update.profession !== undefined) {
    keys.profession = update.profession;
    keys.current_work = update.profession;
  }
  if (audience) {
    keys.audience_picks = knownKeys(AUDIENCE_KEYS, audience.picks);
    keys.audience_other = audience.other;
    keys.audience_needs = audience.needs;
    keys.audience = derivedAudience(audience);
  }
  if (goal) {
    keys.goal_picks = knownKeys(JOURNEY_GOAL_KEYS, goal.picks);
    keys.goal_other = goal.other;
    keys.goals = derivedGoals(goal);
  }
  if (update.story !== undefined) keys.stories = profileLines(update.story);
  if (update.belief !== undefined) keys.opinions = profileLines(update.belief);
  if (update.improve !== undefined) keys.speaking_improvements = profileLines(update.improve);
  return keys;
}

/**
 * Writes the given groups into the user's stored speaker profile, leaving every other key as it is. It is one
 * statement, which D1 runs atomically: two saves of different groups both land, and of two saves of one group
 * the later one stays. The text the first profile was written from (personas.raw_text) is not touched. Returns
 * false when the user has no profile yet: the first one is written by journey setup.
 */
export async function updatePersona(db: D1Database, userId: string, update: ProfileUpdate, at: number): Promise<boolean> {
  const entries = Object.entries(profileKeys(update));
  if (entries.length === 0) throw new TypeError("updatePersona needs at least one group to change");
  // The paths are the fixed keys of profileKeys; only the values are bound, each as JSON.
  const assignments = entries.map(([key]) => `'$.${key}', json(?)`).join(", ");
  // A stored profile that is not a JSON object reads as an empty one, and a save starts from an empty one too:
  // json_set fails on text that is not JSON, and leaves any other value as it was. CASE tries json_type only
  // on valid JSON, where it cannot fail.
  const base = "CASE WHEN json_valid(profile_json) = 0 THEN '{}' WHEN json_type(profile_json) = 'object' THEN profile_json ELSE '{}' END";
  const result = await db.prepare(
    `UPDATE personas SET profile_json = json_set(${base}, ${assignments}), updated_at = ? WHERE user_id = ?`,
  ).bind(...entries.map(([, value]) => JSON.stringify(value)), at, userId).run();
  return result.meta.changes > 0;
}
