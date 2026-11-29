/** A claim older than this is treated as abandoned (the Worker that held it died or timed out). */
export const SCRIPT_CLAIM_STALE_MS = 150_000;

export type ScriptRequestDecision =
  | { action: "return_existing" }
  | { action: "generate" }
  | { action: "reject"; error: "day_locked" | "has_recordings"; status: 403 | 409 };

/**
 * Decides what a script request may do. Prefetch may write the next day's script ahead of time,
 * but only once the day before it is completed, so locked days far ahead are never generated.
 */
export function decideScriptRequest({
  availability,
  previousCompleted,
  hasScript,
  hasRecordings,
  regenerate,
  prefetch,
}: {
  availability: "locked" | "available" | "completed";
  previousCompleted: boolean;
  hasScript: boolean;
  hasRecordings: boolean;
  regenerate: boolean;
  prefetch: boolean;
}): ScriptRequestDecision {
  const upcoming = availability === "locked" && previousCompleted;
  if (availability === "locked" && !(prefetch && upcoming && !regenerate)) return { action: "reject", error: "day_locked", status: 403 };
  if (hasScript && !regenerate) return { action: "return_existing" };
  if (regenerate && hasRecordings) return { action: "reject", error: "has_recordings", status: 409 };
  return { action: "generate" };
}
