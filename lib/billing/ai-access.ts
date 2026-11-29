import { FREE_AI_RECORDINGS } from "./plans";

export type FeedbackAccessInput = {
  isPro: boolean;
  /** Lifetime AI analyses the account has used on recordings other than this one. */
  freeAiUsed: number;
  /** True once this recording has received written coaching. */
  recordingCoached: boolean;
  regenerate: boolean;
};

/**
 * Free accounts get AI feedback on one recording for life. They may retry that recording (for example after
 * an interrupted analysis) until coaching succeeds, but cannot regenerate it or analyse other recordings.
 */
export function feedbackAccess({ isPro, freeAiUsed, recordingCoached, regenerate }: FeedbackAccessInput): "allowed" | "pro_required" {
  if (isPro) return "allowed";
  if (recordingCoached) return regenerate ? "pro_required" : "allowed";
  return freeAiUsed < FREE_AI_RECORDINGS ? "allowed" : "pro_required";
}

/** True when a free account may not run AI feedback on this recording (its one analysis is bound elsewhere). */
export function aiLockedFor(
  coaching: { unlimited: true } | { unlimited: false; remaining: number; free_recording_id: string | null },
  recordingId: string,
): boolean {
  return !coaching.unlimited && coaching.remaining === 0 && coaching.free_recording_id !== recordingId;
}
