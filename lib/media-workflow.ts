import { appEnv } from "./server";
import { shouldMarkWorkflowLost } from "./media-workflow-decision";
export { shouldMarkWorkflowLost } from "./media-workflow-decision";

const ACTIVE_STATUSES = new Set(["queued", "processing"]);

export type WorkflowVersionState = {
  id: string;
  status: string;
  updated_at: number;
  error?: string | null;
};

export async function reconcileWorkflowVersion<T extends WorkflowVersionState>(
  version: T,
  userId: string,
): Promise<T> {
  if (!ACTIVE_STATUSES.has(version.status)) return version;
  const bindings = appEnv();
  const now = Date.now();
  let workflowStatus: string | undefined;
  let workflowNotFound = false;

  if (bindings.MEDIA_WORKFLOW) {
    try {
      const instance = await bindings.MEDIA_WORKFLOW.get(version.id);
      workflowStatus = (await instance.status()).status;
    } catch (error) {
      workflowNotFound = /not found/i.test(error instanceof Error ? error.message : String(error));
    }
  }

  if (!shouldMarkWorkflowLost(version, workflowStatus, workflowNotFound, now)) return version;

  await bindings.DB.prepare(
    `UPDATE recording_versions SET status = 'failed', error = 'workflow_lost', updated_at = ?
     WHERE id = ? AND user_id = ? AND status IN ('queued', 'processing')`,
  ).bind(now, version.id, userId).run();
  const current = await bindings.DB.prepare(
    "SELECT status, error, updated_at FROM recording_versions WHERE id = ? AND user_id = ?",
  ).bind(version.id, userId).first<{ status: string; error: string | null; updated_at: number }>();
  return current ? { ...version, ...current } : version;
}
