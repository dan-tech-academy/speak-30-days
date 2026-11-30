/**
 * The Feedback step while a take's analysis is not ready (FeedbackProcessing, FeedbackFailed): what
 * the answers of `/api/recordings/[id]/feedback` mean for the screen, and the estimate of its progress.
 * Pure, so the browser and the tests read the answers the same way.
 */

/**
 * The analysis reports no progress of its own. As on the device check (OnbCheck), the track is
 * estimated from the time it has run: it fills over 40 seconds (00:12 is 30% on the boards) and waits
 * at 92% until the analysis is in.
 */
export const FEEDBACK_WRITING_SECONDS = 40;
export const FEEDBACK_WRITING_CAP = 92;

/** The share shown written after `seconds` of writing, 0 to 92. */
export function feedbackWritingPercent(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.min(FEEDBACK_WRITING_CAP, Math.round((Math.floor(seconds) * 100) / FEEDBACK_WRITING_SECONDS));
}

type FeedbackBody = { status?: unknown; error?: unknown; updated_at?: unknown };

function bodyOf(body: unknown): FeedbackBody {
  return body && typeof body === "object" ? body as FeedbackBody : {};
}

/**
 * What the step does once its request for an analysis (POST) answers:
 * - "ready": the analysis is in, so the page is drawn again from the server;
 * - "failed": it ended without a result, or was refused; "Try again" is offered;
 * - "follow": another request is writing it, so the step checks on that one;
 * - "redirect": the take is gone or Free's analysis is used elsewhere; the page decides what to show.
 */
export type RequestOutcome = "ready" | "failed" | "follow" | "redirect";

export function afterFeedbackRequest(status: number, body: unknown): RequestOutcome {
  const answer = bodyOf(body);
  if (status >= 200 && status < 300) return answer.status === "ready" ? "ready" : "failed";
  if (status === 409 && answer.error === "feedback_in_progress") return "follow";
  if (status === 402 || status === 404) return "redirect";
  return "failed";
}

/**
 * What a check on the analysis (GET) says:
 * - "ready": it is in;
 * - "running": still written, with when the server began it (epoch ms) when it says;
 * - "stopped": it failed, or nothing was ever started for the take;
 * - "gone": the take no longer exists;
 * - "unknown": no usable answer (a server error); the next check asks again.
 */
export type CheckOutcome =
  | { kind: "ready" }
  | { kind: "running"; startedAt: number | null }
  | { kind: "stopped" }
  | { kind: "gone" }
  | { kind: "unknown" };

export function afterFeedbackCheck(status: number, body: unknown): CheckOutcome {
  if (status === 404) return { kind: "gone" };
  if (status < 200 || status >= 300) return { kind: "unknown" };
  const answer = bodyOf(body);
  if (answer.status === "ready") return { kind: "ready" };
  if (answer.status === "processing") {
    const startedAt = typeof answer.updated_at === "number" && Number.isFinite(answer.updated_at) ? answer.updated_at : null;
    return { kind: "running", startedAt };
  }
  return { kind: "stopped" };
}
