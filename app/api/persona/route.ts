import type { z } from "zod";
import { profileKeys, updatePersona } from "@/lib/persona-update";
import { MAX_PROFILE_JSON_LENGTH } from "@/lib/profile-rules";
import { personaCreateSchema, personaUpdateSchema, profileRefusal } from "@/lib/schemas";
import { appEnv, getUserFromRequest, json } from "@/lib/server";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const row = await appEnv().DB.prepare("SELECT raw_text, profile_json FROM personas WHERE user_id = ?")
    .bind(user.id).first<{ raw_text: string; profile_json: string }>();
  return json({ persona: row ? JSON.parse(row.profile_json) : null, raw_text: row?.raw_text ?? "" });
}

/**
 * 400 for a body the profile schemas refused: with the first refused part and its reason (`empty`,
 * `no_pick` or `too_long`) when one is, so the dialog can put its line under that field.
 */
function refused(error: z.ZodError): Response {
  return json({ error: "invalid_persona", ...profileRefusal(error) }, 400);
}

/**
 * Writes the first speaker profile, at the end of the first setup. Body: { raw_text, persona, about }, the
 * text the AI read, the profile it wrote and About's audience with the Goal step's picks, which are stored
 * with the `audience` and `goals` derived from them. A stored profile is never replaced: Me and a later setup
 * save their changes through PATCH. 200 { ok, persona }; 400 invalid_persona (with the refused part and its
 * reason when there is one); 409 persona_exists, which changes nothing.
 */
export async function PUT(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null);
  const parsed = personaCreateSchema.safeParse(body);
  if (!parsed.success) return refused(parsed.error);
  const { raw_text: rawText, persona, about } = parsed.data;
  const profile = { ...persona, ...profileKeys(about) };
  const profileJson = JSON.stringify(profile);
  if (profileJson.length > MAX_PROFILE_JSON_LENGTH) return json({ error: "invalid_persona" }, 400);
  const written = await appEnv().DB.prepare(
    `INSERT INTO personas(user_id, raw_text, profile_json, updated_at) VALUES(?, ?, ?, ?)
     ON CONFLICT(user_id) DO NOTHING`,
  ).bind(user.id, rawText, profileJson, Date.now()).run();
  if (!written.meta.changes) return json({ error: "persona_exists" }, 409);
  return json({ ok: true, persona: profile });
}

/**
 * Changes some groups of the speaker profile, as Me's dialog and a later setup's About step send them.
 * Body: one or more of { display_name, profession, audience, goal, story, belief, improve }; the rest of
 * the profile is kept. 200 { ok }; 400 invalid_persona, with the first refused part in the dialog's order
 * and its reason (`field`, `reason`) when one is; 404 persona_not_found (journey setup writes the first profile).
 */
export async function PATCH(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null);
  const parsed = personaUpdateSchema.safeParse(body);
  if (!parsed.success) return refused(parsed.error);
  if (!(await updatePersona(appEnv().DB, user.id, parsed.data, Date.now()))) return json({ error: "persona_not_found" }, 404);
  return json({ ok: true });
}
