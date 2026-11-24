import { recordingCreateSchema, isWithinStorageQuota } from "@/lib/schemas";
import { activePlan, appEnv, dayIsAvailable, getUserFromRequest, json } from "@/lib/server";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const recordings = await appEnv().DB.prepare(
    `SELECT r.id, r.plan_id, r.day_number, r.kind, r.mime_type, r.size_bytes, r.duration_ms, r.created_at,
      d.title AS day_title, p.language AS plan_language, p.status AS plan_status
     FROM recordings r
     JOIN plans p ON p.id = r.plan_id
     LEFT JOIN plan_days d ON d.plan_id = r.plan_id AND d.day_number = r.day_number
     WHERE r.user_id = ? AND r.status = 'ready'
     ORDER BY r.created_at DESC`,
  ).bind(user.id).all();
  return json({ recordings: recordings.results, user });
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
  const key = `u/${user.id}/${plan.id}/d${String(parsed.data.day_number).padStart(2, "0")}/${id}.${parsed.data.mime_type.includes("mp4") ? "mp4" : parsed.data.mime_type.includes("webm") ? "webm" : "bin"}`;
  await appEnv().DB.prepare(
    `INSERT INTO recordings(id, user_id, plan_id, day_number, kind, mime_type, r2_key, size_bytes, status, created_at)
     VALUES(?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
  ).bind(id, user.id, plan.id, parsed.data.day_number, parsed.data.kind, parsed.data.mime_type, key, parsed.data.size_bytes, Date.now()).run();
  return json({ id }, 201);
}
