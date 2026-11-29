/** Share of the target rate that still counts as "on pace"; keep in sync with FEEDBACK_SYSTEM in prompts.ts. */
export const PACE_TOLERANCE = 0.1;

export type PaceVerdict = { kind: "on_target" | "fast" | "slow"; percent: number };

export function paceVerdict(rate: number, target: number): PaceVerdict {
  if (!Number.isFinite(rate) || !Number.isFinite(target) || target <= 0) return { kind: "on_target", percent: 0 };
  const delta = (rate - target) / target;
  const percent = Math.round(Math.abs(delta) * 100);
  if (Math.abs(delta) <= PACE_TOLERANCE + 1e-9) return { kind: "on_target", percent };
  return { kind: delta > 0 ? "fast" : "slow", percent };
}
