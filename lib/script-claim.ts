/** The generating request refreshes its claim this often while Claude is writing. */
export const SCRIPT_CLAIM_HEARTBEAT_MS = 15_000;
/** A claim not refreshed for this long is abandoned (its Worker was cancelled or died). */
export const SCRIPT_CLAIM_STALE_MS = 60_000;

export type ScriptRequestDecision =
  | { action: "return_existing" }
  | { action: "generate" }
  | { action: "reject"; error: "day_locked"; status: 403 };

/**
 * Decides what a script request may do. Prefetch may write the next day's script ahead of time,
 * but only once the day before it is completed, so locked days far ahead are never generated. A Rewrite
 * may replace a script that has takes: they keep the text they were recorded with (`keepTakeScripts`).
 */
export function decideScriptRequest({
  availability,
  previousCompleted,
  hasScript,
  regenerate,
  prefetch,
}: {
  availability: "locked" | "available" | "completed";
  previousCompleted: boolean;
  hasScript: boolean;
  regenerate: boolean;
  prefetch: boolean;
}): ScriptRequestDecision {
  const upcoming = availability === "locked" && previousCompleted;
  if (availability === "locked" && !(prefetch && upcoming && !regenerate)) return { action: "reject", error: "day_locked", status: 403 };
  if (hasScript && !regenerate) return { action: "return_existing" };
  return { action: "generate" };
}
