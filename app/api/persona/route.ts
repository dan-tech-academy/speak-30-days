import { updatePersona } from "@/lib/persona-update";
import { personaSchema, personaUpdateSchema } from "@/lib/schemas";
import { appEnv, getUserFromRequest, json } from "@/lib/server";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const row = await appEnv().DB.prepare("SELECT raw_text, profile_json FROM personas WHERE user_id = ?")
    .bind(user.id).first<{ raw_text: string; profile_json: string }>();
  return json({ persona: row ? JSON.parse(row.profile_json) : null, raw_text: row?.raw_text ?? "" });
}

export async function PUT(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null) as { raw_text?: unknown; persona?: unknown } | null;
  const parsed = personaSchema.safeParse(body?.persona);
  if (!parsed.success) return json({ error: "invalid_persona" }, 400);
  const rawText = typeof body?.raw_text === "string" ? body.raw_text : "";
  await appEnv().DB.prepare(
    `INSERT INTO personas(user_id, raw_text, profile_json, updated_at) VALUES(?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET raw_text = excluded.raw_text,
       profile_json = excluded.profile_json, updated_at = excluded.updated_at`,
  ).bind(user.id, rawText, JSON.stringify(parsed.data), Date.now()).run();
  return json({ ok: true, persona: parsed.data });
}

/**
 * Changes some fields of the speaker profile, as the profile dialog on Me edits them. Body: one or more
 * of { display_name, profession, audience, goals }, non-empty; the other fields are kept.
 * 200 { ok }; 400 invalid_persona; 404 persona_not_found (journey setup writes the first profile).
 */
export async function PATCH(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null);
  const parsed = personaUpdateSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid_persona" }, 400);
  if (!(await updatePersona(appEnv().DB, user.id, parsed.data, Date.now()))) return json({ error: "persona_not_found" }, 404);
  return json({ ok: true });
}
