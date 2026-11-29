import { recordingCreateSchema, isWithinStorageQuota } from "@/lib/schemas";
import { listApiRecordings } from "@/lib/practice-data";
import { activePlan, appEnv, dayIsAvailable, getUserFromRequest, json } from "@/lib/server";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  return json({
    recordings: await listApiRecordings(user),
    media_available: Boolean(appEnv().MEDIA_WORKFLOW),
    user,
  });
}

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null);
  const parsed = recordingCreateSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid_recording" }, 400);
  const plan = await activePlan(user.id);
  if (!plan) return json({ error: "plan_required" }, 404);
  if (!(await dayIsAvailable(user, plan.id, parsed.data.day_number))) return json({ error: "day_locked" }, 403);
  if (!isWithinStorageQuota(user.storage_used_bytes, user.storage_quota_bytes, parsed.data.size_bytes)) {
    return json({ error: "quota_exceeded" }, 413);
  }
  const id = crypto.randomUUID();
  const extension = parsed.data.mime_type.split(";")[0].trim().split("/")[1].toLowerCase();
  const key = `u/${user.id}/${plan.id}/d${String(parsed.data.day_number).padStart(2, "0")}/${id}.${extension}`;
  await appEnv().DB.prepare(
    `INSERT INTO recordings(id, user_id, plan_id, day_number, kind, mime_type, r2_key, size_bytes, status, created_at)
     VALUES(?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
  ).bind(id, user.id, plan.id, parsed.data.day_number, parsed.data.kind, parsed.data.mime_type, key, parsed.data.size_bytes, Date.now()).run();
  return json({ id }, 201);
}
