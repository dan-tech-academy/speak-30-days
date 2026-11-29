import { FREE_AI_RECORDINGS } from "./plans";

export type FeedbackAccessInput = {
  isPro: boolean;
  /** Lifetime count of AI coaching sessions the account has used. */
  freeAiUsed: number;
  /** True once this recording has received written coaching. */
  recordingCoached: boolean;
  regenerate: boolean;
};

/**
 * Free accounts get AI feedback on their first recording only. They may retry that recording until
 * coaching succeeds, but cannot regenerate it or analyse further recordings without Pro.
 */
export function feedbackAccess({ isPro, freeAiUsed, recordingCoached, regenerate }: FeedbackAccessInput): "allowed" | "pro_required" {
  if (isPro) return "allowed";
  if (recordingCoached) return regenerate ? "pro_required" : "allowed";
  return freeAiUsed < FREE_AI_RECORDINGS ? "allowed" : "pro_required";
}
