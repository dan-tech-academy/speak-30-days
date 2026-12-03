import { recordingCreateSchema, isWithinStorageQuota } from "@/lib/schemas";
import { listApiRecordings } from "@/lib/practice-data";
import { now } from "@/lib/clock";
import { appEnv, currentJourney, findJourney, getUserFromRequest, json, mayRecordDay } from "@/lib/server";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  return json({
    recordings: await listApiRecordings(user),
    media_available: Boolean(appEnv().MEDIA_WORKFLOW),
    user,
  });
}

/**
 * Takes one account may open in 24 hours. Far above any real practice, it bounds the rows, and the script
 * copies each take may come to hold (`keepTakeScripts`), that one account can add to the database in a day.
 */
const MAX_TAKES_PER_DAY = 200;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Opens an upload for a take. Body: plan_id (the journey; without it, the most recent running journey),
 * day_number, kind, mime_type, size_bytes. Pro may record any day of the journey, Free the days the
 * journey's rhythm has opened. 201 { id }; 400 invalid_recording or invalid_day; 403 day_locked; 404
 * journey_not_found or plan_required; 413 quota_exceeded; 429 too_many_takes when the account opened
 * MAX_TAKES_PER_DAY takes in the last 24 hours.
 */
export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null);
  const parsed = recordingCreateSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid_recording" }, 400);
  const journey = parsed.data.plan_id ? await findJourney(user.id, parsed.data.plan_id) : await currentJourney(user.id);
  if (!journey) return json({ error: parsed.data.plan_id ? "journey_not_found" : "plan_required" }, 404);
  if (parsed.data.day_number > journey.days) return json({ error: "invalid_day" }, 400);
  if (!(await mayRecordDay(user, journey, parsed.data.day_number))) return json({ error: "day_locked" }, 403);
  if (!isWithinStorageQuota(user.storage_used_bytes, user.storage_quota_bytes, parsed.data.size_bytes)) {
    return json({ error: "quota_exceeded" }, 413);
  }
  const createdAt = now().getTime();
  const recent = await appEnv().DB.prepare("SELECT COUNT(*) AS count FROM recordings WHERE user_id = ? AND created_at > ?")
    .bind(user.id, createdAt - DAY_MS).first<{ count: number }>();
  if ((recent?.count ?? 0) >= MAX_TAKES_PER_DAY) return json({ error: "too_many_takes" }, 429);
  const id = crypto.randomUUID();
  const extension = parsed.data.mime_type.split(";")[0].trim().split("/")[1].toLowerCase();
  const key = `u/${user.id}/${journey.id}/d${String(parsed.data.day_number).padStart(2, "0")}/${id}.${extension}`;
  await appEnv().DB.prepare(
    `INSERT INTO recordings(id, user_id, plan_id, day_number, kind, mime_type, r2_key, size_bytes, status, created_at)
     VALUES(?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
  ).bind(id, user.id, journey.id, parsed.data.day_number, parsed.data.kind, parsed.data.mime_type, key, parsed.data.size_bytes, createdAt).run();
  return json({ id }, 201);
}
