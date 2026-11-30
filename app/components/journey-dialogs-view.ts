/* The rules of the journey dialogs (options, rename, delete), kept pure so they can be tested. Imports are
   relative because vitest, which tests this file, does not resolve the "@/" path alias. */
import { MAX_JOURNEY_NAME_LENGTH } from "../../lib/journey-rules";

/**
 * What "Save" in the rename dialog does with the text in the field, by the rule of
 * `PATCH /api/journeys/[id]` (1 to 80 characters once trimmed):
 * - "invalid": a name the server would refuse; the dialog stays open, as no error is drawn;
 * - "unchanged": the journey already has that name; the dialog closes without a request;
 * - "save": the trimmed name is sent.
 */
export type RenameStep = { kind: "invalid" } | { kind: "unchanged" } | { kind: "save"; name: string };

export function renameStep(value: string, current: string): RenameStep {
  const name = value.trim();
  if (name.length === 0 || name.length > MAX_JOURNEY_NAME_LENGTH) return { kind: "invalid" };
  if (name === current) return { kind: "unchanged" };
  return { kind: "save", name };
}

/**
 * What the dialogs make of the answer to a rename or a delete:
 * - "done": the change is saved;
 * - "gone": the journey no longer exists (deleted in another tab), so the screen leaves it;
 * - "sign-in": the session ended;
 * - "failed": anything else; the dialog stays open and the request can be sent again.
 */
export type JourneyAnswer = "done" | "gone" | "sign-in" | "failed";

export function journeyAnswer(status: number): JourneyAnswer {
  if (status === 401) return "sign-in";
  if (status === 404) return "gone";
  if (status >= 200 && status < 300) return "done";
  return "failed";
}
