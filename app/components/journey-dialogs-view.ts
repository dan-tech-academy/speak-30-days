/* The rules of the journey dialogs (options, rename, delete), kept pure so they can be tested. Imports are
   relative because vitest, which tests this file, does not resolve the "@/" path alias. */
import { MAX_JOURNEY_NAME_LENGTH } from "../../lib/journey-rules";

/**
 * What "Save" in the rename dialog does with the text in the field, by the rule of
 * `PATCH /api/journeys/[id]` (1 to 80 characters once trimmed):
 * - "empty": nothing to save; the dialog shows MainRenameError's empty line under the field;
 * - "unchanged": the journey already has that name; the dialog closes without a request;
 * - "too-long": a name the route refuses. The field's `maxLength` keeps a person from typing one, so it can
 *   only come from a script; the dialog answers it as the route's 400 would, with the failed line;
 * - "save": the trimmed name is sent.
 */
export type RenameStep = { kind: "empty" } | { kind: "unchanged" } | { kind: "too-long" } | { kind: "save"; name: string };

export function renameStep(value: string, current: string): RenameStep {
  const name = value.trim();
  if (name.length === 0) return { kind: "empty" };
  if (name === current) return { kind: "unchanged" };
  if (name.length > MAX_JOURNEY_NAME_LENGTH) return { kind: "too-long" };
  return { kind: "save", name };
}

/**
 * What the dialogs make of the answer to a rename or a delete:
 * - "done": the change is saved;
 * - "gone": the journey no longer exists (deleted in another tab), so the screen leaves it;
 * - "sign-in": the session ended;
 * - "failed": anything else; the dialog stays open, shows its failed line, and the request can be sent again.
 */
export type JourneyAnswer = "done" | "gone" | "sign-in" | "failed";

export function journeyAnswer(status: number): JourneyAnswer {
  if (status === 401) return "sign-in";
  if (status === 404) return "gone";
  if (status >= 200 && status < 300) return "done";
  return "failed";
}

/**
 * The error line of a dialog (owner, 2026-11-30): "empty" for a rename with no name, which sits under the
 * name field; "failed" for a rename or a delete that did not go through (a refused name, a server error or
 * no connection), which sits above the action that tries again.
 */
export type DialogError = "empty" | "failed";

/** The words of each line, as MainRenameError and MainDeleteError write them. */
export const RENAME_ERRORS: Record<DialogError, string> = {
  // Non-breaking spaces keep "Type one, then save" and "then try again" together on a phone line.
  empty: "The name is empty. Type one, then save.",
  failed: "The new name didn’t save. Check your connection, then try again.",
};
export const DELETE_FAILED = "We couldn’t delete the journey. Check your connection, then try again.";

/** The rename line once the person types: an empty name's line goes, a failed save's line stays until the next Save. */
export function errorAfterTyping(error: DialogError | null): DialogError | null {
  return error === "empty" ? null : error;
}

/**
 * The rename line as Save is pressed, before any answer: an empty name shows its line, and a name the route
 * refuses shows the failed line, as its 400 would. Otherwise the line goes: the dialog closes on an
 * unchanged name, and a new request is under way for a new one.
 */
export function errorOnSave(step: RenameStep): DialogError | null {
  if (step.kind === "empty") return "empty";
  if (step.kind === "too-long") return "failed";
  return null;
}

/**
 * The line once a rename or a delete is answered: only a failure shows one. A saved change and a journey
 * that is gone close the dialog, and a signed-out person goes to sign in.
 */
export function errorAfterAnswer(answer: JourneyAnswer): DialogError | null {
  return answer === "failed" ? "failed" : null;
}
