const ACTIVE_STATUSES = new Set(["queued", "processing"]);
const TERMINAL_STATUSES = new Set(["errored", "terminated", "complete"]);
const WORKFLOW_TIMEOUT_MS = 2 * 60 * 60 * 1000;

export type WorkflowObservation =
  | { kind: "status"; status: string }
  | { kind: "not-found" }
  | { kind: "status-error" }
  | { kind: "get-error" }
  | { kind: "unavailable" };

export function shouldMarkWorkflowLost(
  version: { status: string; updated_at: number },
  observation: WorkflowObservation,
  now = Date.now(),
): boolean {
  if (!ACTIVE_STATUSES.has(version.status)) return false;
  if (observation.kind === "not-found") return true;
  if (observation.kind === "status") return TERMINAL_STATUSES.has(observation.status);
  if (observation.kind === "get-error") return false;
  return now - version.updated_at > WORKFLOW_TIMEOUT_MS;
}
