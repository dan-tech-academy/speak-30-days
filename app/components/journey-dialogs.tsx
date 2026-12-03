"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { MAX_JOURNEY_NAME_LENGTH } from "@/lib/journey-rules";
import { Dialog } from "./ui/dialog";
import { isSubmitEnter } from "./ui/enter-key";
import { ErrorLine } from "./ui/error-line";
import { collapseAway } from "./motion";
import { deleteNoteParts } from "./journeys-text";
import {
  DELETE_FAILED, RENAME_ERRORS, errorAfterAnswer, errorAfterTyping, errorOnSave, journeyAnswer, renameStep,
  type DialogError, type JourneyAnswer,
} from "./journey-dialogs-view";

export type JourneyDialogStep = "options" | "rename" | "delete";

/** What the dialogs say about a journey. */
export type DialogJourney = { id: string; name: string; takes: number };

const TITLE_STYLE = { fontSize: "19px", lineHeight: "1.3", textWrap: "pretty" } as const;

/**
 * The error line a dialog shows: the dialog it belongs to, and the attempt that drew it. Each attempt that
 * ends in a line draws a new one, so a repeated failure is announced again.
 */
type ShownError = { step: JourneyDialogStep; reason: DialogError; attempt: number };

/**
 * Folds away the journey's tile, row or pill in every layout that draws one (`data-journey-id`), all
 * together, before the list loads again without it. A layout the window hides has nothing to fold.
 */
function foldAway(journeyId: string): Promise<void> {
  const items = document.querySelectorAll(`[data-journey-id="${CSS.escape(journeyId)}"]`);
  return Promise.all(Array.from(items, (item) => collapseAway(item))).then(() => undefined);
}

/**
 * The dialog of choices behind a journey's three dots and the two dialogs it leads to, as drawn on
 * MainMenu, MainRename and MainDelete, and centred on DeskTodayMenu, DeskTodayRename and
 * DeskTodayDelete. Today and Journeys open them from their own buttons. A failed rename or delete keeps
 * its dialog open with the line of MainRenameError or MainDeleteError.
 */
export function JourneyDialogs({
  journey,
  step,
  onStep,
  onClose,
  center = false,
  afterDelete = "refresh",
}: {
  journey: DialogJourney;
  step: JourneyDialogStep;
  onStep: (step: JourneyDialogStep) => void;
  onClose: () => void;
  /** Centred, as on a large screen; at the bottom otherwise, as on a phone. */
  center?: boolean;
  /**
   * Where the screen goes once the journey is gone, after a delete or a rename that finds it deleted:
   * "refresh" reloads the current screen; "list" leaves the journey's own screen for Journeys.
   */
  afterDelete?: "refresh" | "list";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sending = useRef(false);
  // The request under way, drawn as the activity indicator on the button that sent it (Save or Delete journey).
  const [busy, setBusy] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  // An answer that arrives after the person has left (a slow delete, a rename answered with 401)
  // must not move them away from where they went.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [noteBefore, noteCount, noteAfter] = deleteNoteParts(journey.takes);
  const [error, setError] = useState<ShownError | null>(null);
  const attempts = useRef(0);
  // A line belongs to the dialog that drew it.
  const shown = error?.step === step ? error : null;

  /** Draws a new error line in the open dialog, or takes the line away. */
  function showError(reason: DialogError | null) {
    if (!reason) {
      setError(null);
      return;
    }
    attempts.current += 1;
    setError({ step, reason, attempt: attempts.current });
  }

  /** Sends the request and reads its answer. A failure, answered or not, is logged and read as "failed". */
  async function request(method: "PATCH" | "DELETE", body: unknown): Promise<JourneyAnswer> {
    const failure = method === "DELETE" ? "Deleting the journey failed" : "Renaming the journey failed";
    try {
      const response = await fetch(`/api/journeys/${encodeURIComponent(journey.id)}`, {
        method,
        ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
      });
      const answer = journeyAnswer(response.status);
      if (answer === "failed") console.error(failure, `${method} /api/journeys/${journey.id} answered ${response.status}`);
      return answer;
    } catch (cause) {
      console.error(failure, cause);
      return "failed";
    }
  }

  /**
   * Sends one request about the journey at a time, its button busy while it runs; a second click meanwhile
   * is ignored. A new attempt takes the last one's line away. A signed-out person goes to sign in, the button
   * staying busy until that page is in; any other failure keeps the dialog open with its failed line, and
   * both routes are safe to send again.
   */
  async function send(method: "PATCH" | "DELETE", body: unknown, onAnswer: (answer: JourneyAnswer) => void) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    showError(null);
    // `request` reads every failure as "failed", so it always answers.
    const answer = await request(method, body);
    if (!mounted.current) return;
    if (answer === "sign-in") {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    const line = errorAfterAnswer(answer);
    if (line) {
      sending.current = false;
      setBusy(false);
      showError(line);
      return;
    }
    onAnswer(answer);
  }

  /**
   * Leaves the journey once it is gone. A list stays: the dialog closes as the journey's tile, row or pill
   * folds away, then the list loads again without it. The journey's own screen gives way to Journeys, and
   * the dialog stays with its button busy until that page is in.
   */
  function leave() {
    if (afterDelete === "list") {
      router.replace("/journeys");
      return;
    }
    onClose();
    void foldAway(journey.id).then(() => router.refresh());
  }

  function remove() {
    // A journey that is already gone (deleted in another tab) is what the person asked for.
    return send("DELETE", undefined, leave);
  }

  function rename() {
    // A Save while a request runs is ignored, whatever the field holds by then.
    if (sending.current) return;
    const next = renameStep(nameField.current?.value ?? "", journey.name);
    if (next.kind === "unchanged") {
      onClose();
      return;
    }
    if (next.kind !== "save") {
      // An empty name shows its line under the field, and a name the route refuses shows the failed line,
      // as the route's 400 would. Each Save draws its line anew; the dialog stays open and sends nothing.
      showError(errorOnSave(next));
      return;
    }
    return send("PATCH", { name: next.name }, (answer) => {
      // A journey deleted meanwhile leaves the screen as a deleted one does.
      if (answer === "gone") {
        leave();
        return;
      }
      // The screen loads again and shows the new name.
      onClose();
      router.refresh();
    });
  }

  function renameTyped() {
    // Typing fixes an empty name, so its line goes; a failed save's line stays until the next Save.
    if (shown && !errorAfterTyping(shown.reason)) setError(null);
  }

  function renameOnEnter(event: KeyboardEvent<HTMLInputElement>) {
    // Enter saves, as in any one-field form; an input method confirming a word keeps its Enter.
    if (!isSubmitEnter(event)) return;
    event.preventDefault();
    void rename();
  }

  if (step === "options") {
    return (
      <Dialog key="options" onClose={onClose} labelledBy="opt-title" center={center}>
        <h2 id="opt-title" className="display" style={TITLE_STYLE}>{journey.name}</h2>
        <div className="stack" style={{ "--gap": "10px" }}>
          <button className="btn btn-line btn-lg btn-block" type="button" onClick={() => onStep("rename")}>Rename</button>
          <button className="btn btn-line btn-lg btn-block" type="button" onClick={() => onStep("delete")}>Delete journey</button>
          <button className="btn btn-quiet btn-lg btn-block" type="button" onClick={onClose}>Cancel</button>
        </div>
      </Dialog>
    );
  }
  if (step === "rename") {
    return (
      <Dialog key="rename" onClose={onClose} labelledBy="ren-title" center={center}>
        <h2 id="ren-title" className="display" style={TITLE_STYLE}>Rename journey</h2>
        {/* The dialog moves focus here, so the name can be typed at once. The browser's own suggestions
            would draw a list the design does not have. While a line shows, the field points at it, and
            only an empty name marks the field invalid (MainRenameError). */}
        <input
          ref={nameField}
          className="input mr-input"
          type="text"
          name="name"
          aria-labelledby="ren-title"
          aria-invalid={shown ? shown.reason === "empty" : undefined}
          aria-describedby={shown ? "ren-error" : undefined}
          defaultValue={journey.name}
          maxLength={MAX_JOURNEY_NAME_LENGTH}
          autoComplete="off"
          onChange={renameTyped}
          onKeyDown={renameOnEnter}
        />
        {/* Under the field and above Save, where both of MainRenameError's lines sit. */}
        {shown && <ErrorLine key={shown.attempt} id="ren-error">{RENAME_ERRORS[shown.reason]}</ErrorLine>}
        <div className="stack" style={{ "--gap": "10px" }}>
          <button className="btn btn-air btn-lg btn-block" type="button" aria-busy={busy || undefined} onClick={() => void rename()}>Save</button>
          <button className="btn btn-line btn-lg btn-block" type="button" onClick={onClose}>Cancel</button>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog key="delete" onClose={onClose} role="alertdialog" labelledBy="del-title" describedBy="del-note" center={center}>
      <div className="stack" style={{ "--gap": "8px" }}>
        <h2 id="del-title" className="display" style={TITLE_STYLE}>Delete {journey.name}?</h2>
        <p id="del-note" className="muted">{noteBefore}{noteCount}{noteAfter}</p>
      </div>
      {/* Above "Delete journey", which tries again (MainDeleteError). */}
      {shown && <ErrorLine key={shown.attempt}>{DELETE_FAILED}</ErrorLine>}
      <div className="stack" style={{ "--gap": "10px" }}>
        <button className="btn btn-ink btn-lg btn-block" type="button" aria-busy={busy || undefined} onClick={() => void remove()}>Delete journey</button>
        {/* A choice that cannot be undone starts on Cancel. */}
        <button className="btn btn-line btn-lg btn-block" type="button" autoFocus onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}
