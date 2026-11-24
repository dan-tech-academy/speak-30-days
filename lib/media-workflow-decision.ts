const ACTIVE_STATUSES = new Set(["queued", "processing"]);
const TERMINAL_STATUSES = new Set(["errored", "terminated", "complete"]);
const WORKFLOW_TIMEOUT_MS = 30 * 60 * 1000;

export function shouldMarkWorkflowLost(
  version: { status: string; updated_at: number },
  workflowStatus?: string,
  workflowNotFound = false,
  now = Date.now(),
): boolean {
  if (!ACTIVE_STATUSES.has(version.status)) return false;
  if (now - version.updated_at > WORKFLOW_TIMEOUT_MS || workflowNotFound) return true;
  return workflowStatus !== undefined && TERMINAL_STATUSES.has(workflowStatus);
}
