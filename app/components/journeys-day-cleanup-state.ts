/**
 * The clean-up of a take on DayDetail (DayDetailCleanup, DayDetailCleaning, DayDetailCleaned): what
 * the answers of `/api/recordings/[id]/clean` mean for the control over the take's picture. Pure, so
 * the browser and the tests read the answers the same way.
 */

/** The three clean-up options, as `POST /api/recordings/[id]/clean` takes them. */
export type CleanupOptions = { denoise: boolean; cut_silence: boolean; cut_fillers: boolean };

/** All three on, as the clean-up has always started. */
export const ALL_CLEANUP_OPTIONS: CleanupOptions = { denoise: true, cut_silence: true, cut_fillers: true };

/** What the clean-up of one take shows over its picture. */
export type CleanupState =
  /** Not known yet, or the server could not say: nothing is shown. */
  | { kind: "unknown" }
  /** No cleaned copy, or the last clean-up failed: "Clean up" when the member can start one. */
  | { kind: "none"; available: boolean; options: CleanupOptions }
  /** The copy is being made: "Cleaning up". */
  | { kind: "cleaning" }
  /** The cleaned copy exists: the Original and Cleaned switch. */
  | { kind: "ready" };

/** Options as stored with a clean-up; anything unreadable counts as on, the default. */
export function cleanupOptionsFrom(value: unknown): CleanupOptions {
  const options = value && typeof value === "object" ? value as Partial<Record<keyof CleanupOptions, unknown>> : {};
  const pick = (key: keyof CleanupOptions): boolean => {
    const option = options[key];
    return typeof option === "boolean" ? option : true;
  };
  return { denoise: pick("denoise"), cut_silence: pick("cut_silence"), cut_fillers: pick("cut_fillers") };
}

/** True when at least one option is on; the server refuses a clean-up without one. */
export function anyCleanupOption(options: CleanupOptions): boolean {
  return options.denoise || options.cut_silence || options.cut_fillers;
}

type CleanBody = { version?: { status?: unknown; options?: unknown } | null; available?: unknown; error?: unknown };

/**
 * The state from the answer of `GET /api/recordings/[id]/clean`: 200 with the take's copy, or 404
 * `version_not_found` when it has none. Both say whether the member can start a clean-up.
 */
export function cleanupStateFrom(status: number, body: unknown): CleanupState {
  const data: CleanBody = body && typeof body === "object" ? body as CleanBody : {};
  const available = data.available === true;
  if (status === 404 && data.error === "version_not_found") {
    return { kind: "none", available, options: ALL_CLEANUP_OPTIONS };
  }
  if (status < 200 || status >= 300 || !data.version) return { kind: "unknown" };
  switch (data.version.status) {
    case "queued":
    case "processing":
      return { kind: "cleaning" };
    case "ready":
      return { kind: "ready" };
    case "failed":
      // A failed clean-up goes back to the button, with the options it was started with.
      return { kind: "none", available, options: cleanupOptionsFrom(data.version.options) };
    default:
      return { kind: "unknown" };
  }
}
