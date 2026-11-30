import { appEnv, getUserFromRequest, json, todayForUser } from "@/lib/server";
import { MAX_RECORDING_BYTES } from "@/lib/schemas";
import { now } from "@/lib/clock";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const contentLength = Number(request.headers.get("content-length"));
  if (!Number.isInteger(contentLength) || contentLength <= 0) return json({ error: "content_length_required" }, 411);
  if (contentLength > MAX_RECORDING_BYTES) return json({ error: "file_too_large" }, 413);
  const bindings = appEnv();
  const recording = await bindings.DB.prepare(
    "SELECT * FROM recordings WHERE id = ? AND user_id = ?",
  ).bind(id, user.id).first<{ id: string; plan_id: string; day_number: number; r2_key: string; mime_type: string; status: string }>();
  if (!recording) return json({ error: "recording_not_found" }, 404);
  if (recording.status !== "pending") return json({ error: "already_uploaded" }, 409);
  if (user.storage_used_bytes + contentLength > user.storage_quota_bytes) return json({ error: "quota_exceeded" }, 413);
  if (!request.body) return json({ error: "empty_upload" }, 400);

  const object = await bindings.RECORDINGS.put(recording.r2_key, request.body, {
    httpMetadata: { contentType: recording.mime_type },
  });
  if (object.size !== contentLength || object.size > MAX_RECORDING_BYTES) {
    await bindings.RECORDINGS.delete(recording.r2_key);
    return json({ error: "invalid_upload_size" }, object.size > MAX_RECORDING_BYTES ? 413 : 400);
  }
  const reservation = await bindings.DB.prepare(
    `UPDATE users SET storage_used_bytes = storage_used_bytes + ?
     WHERE id = ? AND storage_used_bytes + ? <= storage_quota_bytes`,
  ).bind(object.size, user.id, object.size).run();
  if (!reservation.meta.changes) {
    await bindings.RECORDINGS.delete(recording.r2_key);
    return json({ error: "quota_exceeded" }, 413);
  }

  const duration = Number(new URL(request.url).searchParams.get("duration_ms")) || null;
  const finishedAt = now().getTime();
  let readyChanges = 0;
  try {
    // The first take of a day records the day; recording the last day finishes the journey.
    const finalized = await bindings.DB.batch([
      bindings.DB.prepare(
        `UPDATE recordings SET status = 'ready', size_bytes = ?, duration_ms = ?
         WHERE id = ? AND user_id = ? AND status = 'pending'`,
      ).bind(object.size, duration, id, user.id),
      bindings.DB.prepare(
        `UPDATE plan_days SET completed_at = ?, completed_local_date = ?
         WHERE plan_id = ? AND day_number = ? AND completed_at IS NULL
           AND EXISTS (SELECT 1 FROM recordings WHERE id = ? AND status = 'ready')`,
      ).bind(finishedAt, todayForUser(user), recording.plan_id, recording.day_number, id),
      bindings.DB.prepare(
        `UPDATE plans SET status = 'finished', finished_at = ?
         WHERE id = ? AND user_id = ? AND status = 'active'
           AND NOT EXISTS (SELECT 1 FROM plan_days WHERE plan_id = ? AND completed_local_date IS NULL)`,
      ).bind(finishedAt, recording.plan_id, user.id, recording.plan_id),
    ]);
    readyChanges = finalized[0]?.meta.changes ?? 0;
  } catch (error) {
    await Promise.allSettled([
      bindings.DB.prepare(
        "UPDATE users SET storage_used_bytes = MAX(0, storage_used_bytes - ?) WHERE id = ?",
      ).bind(object.size, user.id).run(),
      bindings.RECORDINGS.delete(recording.r2_key),
    ]);
    console.error("Recording upload finalization failed", error);
    return json({ error: "upload_finalize_failed" }, 500);
  }
  if (!readyChanges) {
    await Promise.allSettled([
      bindings.DB.prepare(
        "UPDATE users SET storage_used_bytes = MAX(0, storage_used_bytes - ?) WHERE id = ?",
      ).bind(object.size, user.id).run(),
      bindings.RECORDINGS.delete(recording.r2_key),
    ]);
    return json({ error: "already_uploaded" }, 409);
  }
  return json({ ok: true, size_bytes: object.size });
}
