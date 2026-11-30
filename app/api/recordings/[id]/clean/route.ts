import { recordingCleanOptionsSchema } from "@/lib/schemas";
import { isPro } from "@/lib/entitlements";
import { reconcileWorkflowVersion } from "@/lib/media-workflow";
import { appEnv, getUserFromRequest, json, todayForUser } from "@/lib/server";

type RouteContext = { params: Promise<{ id: string }> };
type VersionRow = {
  id: string;
  status: "queued" | "processing" | "ready" | "failed";
  options_json: string;
  size_bytes: number;
  duration_ms: number | null;
  error: string | null;
  edit_json: string | null;
  updated_at: number;
  r2_key: string | null;
};

function dto(row: VersionRow) {
  let options = { denoise: true, cut_silence: true, cut_fillers: true };
  let plan: { removed_ms?: number; removed?: { reason: string }[] } | null = null;
  try { options = JSON.parse(row.options_json); } catch {}
  try { plan = row.edit_json ? JSON.parse(row.edit_json) : null; } catch {}
  return {
    id: row.id,
    status: row.status,
    options,
    size_bytes: row.size_bytes,
    duration_ms: row.duration_ms,
    error: row.error,
    stats: plan ? {
      removed_ms: plan.removed_ms ?? 0,
      cuts: {
        silence: plan.removed?.filter((item) => item.reason === "silence").length ?? 0,
        filler: plan.removed?.filter((item) => item.reason === "filler").length ?? 0,
      },
    } : null,
    updated_at: row.updated_at,
  };
}

async function findVersion(id: string, userId: string) {
  return appEnv().DB.prepare(
    `SELECT id, status, options_json, size_bytes, duration_ms, error, edit_json, updated_at, r2_key
     FROM recording_versions WHERE recording_id = ? AND user_id = ? AND kind = 'cleaned'`,
  ).bind(id, userId).first<VersionRow>();
}

export async function GET(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const row = await findVersion(id, user.id);
  const version = row ? await reconcileWorkflowVersion(row, user.id) : null;
  // Whether this member can start a clean-up here: Pro, on a deployment that runs the media service.
  const available = isPro(user) && Boolean(appEnv().MEDIA_WORKFLOW);
  return version
    ? json({ version: dto(version), available })
    : json({ error: "version_not_found", available }, 404);
}

export async function POST(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  if (!isPro(user)) return json({ error: "pro_required" }, 402);
  const bindings = appEnv();
  const workflow = bindings.MEDIA_WORKFLOW;
  const { id } = await context.params;
  const row = await findVersion(id, user.id);
  const existing = row ? await reconcileWorkflowVersion(row, user.id) : null;
  if (!workflow) return json({ error: "media_unavailable" }, 503);
  const recording = await bindings.DB.prepare(
    `SELECT id, size_bytes FROM recordings
     WHERE id = ? AND user_id = ? AND status = 'ready'`,
  ).bind(id, user.id).first<{ id: string; size_bytes: number }>();
  if (!recording) return json({ error: "recording_not_found" }, 404);
  if (existing && ["queued", "processing"].includes(existing.status)) {
    return json({ error: "processing_in_progress" }, 409);
  }
  const body = await request.json().catch(() => null);
  const parsed = recordingCleanOptionsSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid_clean_options" }, 400);
  const day = todayForUser(user);
  const usage = await bindings.DB.prepare("SELECT jobs FROM media_usage WHERE user_id = ? AND day = ?")
    .bind(user.id, day).first<{ jobs: number }>();
  if ((usage?.jobs ?? 0) >= 20) return json({ error: "media_rate_limited" }, 429);
  const oldSize = existing?.size_bytes ?? 0;
  const quota = await bindings.DB.prepare(
    `SELECT storage_used_bytes, storage_quota_bytes FROM users WHERE id = ?`,
  ).bind(user.id).first<{ storage_used_bytes: number; storage_quota_bytes: number }>();
  if (!quota || quota.storage_used_bytes + recording.size_bytes - oldSize > quota.storage_quota_bytes) {
    return json({ error: "quota_exceeded" }, 413);
  }
  const reserved = await bindings.DB.prepare(
    `INSERT INTO media_usage(user_id, day, jobs) VALUES(?, ?, 1)
     ON CONFLICT(user_id, day) DO UPDATE SET jobs = jobs + 1 WHERE jobs < 20
     RETURNING jobs`,
  ).bind(user.id, day).first<{ jobs: number }>();
  if (!reserved) return json({ error: "media_rate_limited" }, 429);

  if (existing) {
    if (existing.r2_key) await bindings.RECORDINGS.delete(existing.r2_key);
    await bindings.DB.batch([
      bindings.DB.prepare("UPDATE users SET storage_used_bytes = MAX(0, storage_used_bytes - ?) WHERE id = ?")
        .bind(oldSize, user.id),
      bindings.DB.prepare("DELETE FROM recording_versions WHERE id = ? AND user_id = ?")
        .bind(existing.id, user.id),
    ]);
  }
  const versionId = crypto.randomUUID();
  const now = Date.now();
  await bindings.DB.prepare(
    `INSERT INTO recording_versions(id, recording_id, user_id, kind, status, options_json, created_at, updated_at)
     VALUES(?, ?, ?, 'cleaned', 'queued', ?, ?, ?)`,
  ).bind(versionId, id, user.id, JSON.stringify(parsed.data), now, now).run();
  try {
    await workflow.create({ id: versionId, params: { versionId } });
  } catch (error) {
    await bindings.DB.prepare(
      "UPDATE recording_versions SET status = 'failed', error = 'workflow_unavailable', updated_at = ? WHERE id = ?",
    ).bind(Date.now(), versionId).run();
    console.error("Unable to start clean workflow", error);
    return json({ error: "workflow_unavailable" }, 503);
  }
  const version = await findVersion(id, user.id);
  return json({ version: version && dto(version) }, 202);
}

export async function DELETE(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const bindings = appEnv();
  const row = await findVersion(id, user.id);
  const version = row ? await reconcileWorkflowVersion(row, user.id) : null;
  if (!version) return json({ error: "version_not_found" }, 404);
  if (version.status === "queued" || version.status === "processing") {
    return json({ error: "processing_in_progress" }, 409);
  }
  if (version.r2_key) await bindings.RECORDINGS.delete(version.r2_key);
  await bindings.DB.batch([
    bindings.DB.prepare("UPDATE users SET storage_used_bytes = MAX(0, storage_used_bytes - ?) WHERE id = ?")
      .bind(version.size_bytes, user.id),
    bindings.DB.prepare("DELETE FROM recording_versions WHERE id = ? AND user_id = ?")
      .bind(version.id, user.id),
  ]);
  return json({ ok: true });
}
