"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { MAX_JOURNEY_NAME_LENGTH } from "@/lib/journey-rules";
import { Dialog } from "./ui/dialog";
import { deleteNoteParts } from "./journeys-text";
import { journeyAnswer, renameStep, type JourneyAnswer } from "./journey-dialogs-view";

export type JourneyDialogStep = "options" | "rename" | "delete";

/** What the dialogs say about a journey. */
export type DialogJourney = { id: string; name: string; takes: number };

const TITLE_STYLE = { fontSize: "19px", lineHeight: "1.3", textWrap: "pretty" } as const;

/**
 * The dialog of choices behind a journey's three dots and the two dialogs it leads to, as drawn on
 * MainMenu, MainRename and MainDelete, and centred on DeskTodayMenu, DeskTodayRename and
 * DeskTodayDelete. Today and Journeys open them from their own buttons.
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

  /**
   * Sends one request about the journey at a time; a second click while it runs is ignored, as no busy
   * state is drawn. A signed-out person goes to sign in. Any other failure keeps the dialog open and is
   * logged, because the design draws no failure state; both routes are safe to send again.
   */
  async function send(method: "PATCH" | "DELETE", body: unknown, onAnswer: (answer: JourneyAnswer) => void) {
    if (sending.current) return;
    sending.current = true;
    try {
      const response = await fetch(`/api/journeys/${encodeURIComponent(journey.id)}`, {
        method,
        ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
      });
      const answer = journeyAnswer(response.status);
      if (!mounted.current) return;
      if (answer === "sign-in") {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (answer === "failed") throw new Error(`${method} /api/journeys/${journey.id} answered ${response.status}`);
      onAnswer(answer);
    } catch (error) {
      console.error(method === "DELETE" ? "Deleting the journey failed" : "Renaming the journey failed", error);
    } finally {
      sending.current = false;
    }
  }

  function leave() {
    if (afterDelete === "list") router.replace("/journeys");
    else router.refresh();
  }

  function remove() {
    // A journey that is already gone (deleted in another tab) is what the person asked for.
    return send("DELETE", undefined, () => {
      onClose();
      leave();
    });
  }

  function rename() {
    const next = renameStep(nameField.current?.value ?? "", journey.name);
    if (next.kind === "unchanged") {
      onClose();
      return;
    }
    // An empty name has no drawn error: the dialog stays open, as after a refused save.
    if (next.kind === "invalid") return;
    return send("PATCH", { name: next.name }, (answer) => {
      onClose();
      // The screen loads again and shows the new name; a journey deleted meanwhile has left it.
      if (answer === "gone") leave();
      else router.refresh();
    });
  }

  function renameOnEnter(event: KeyboardEvent<HTMLInputElement>) {
    // Enter saves, as in any one-field form; an input method still composing a word keeps its Enter.
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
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
            would draw a list the design does not have. */}
        <input
          ref={nameField}
          className="input mr-input"
          type="text"
          name="name"
          aria-labelledby="ren-title"
          defaultValue={journey.name}
          maxLength={MAX_JOURNEY_NAME_LENGTH}
          autoComplete="off"
          onKeyDown={renameOnEnter}
        />
        <div className="stack" style={{ "--gap": "10px" }}>
          <button className="btn btn-air btn-lg btn-block" type="button" onClick={() => void rename()}>Save</button>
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
      <div className="stack" style={{ "--gap": "10px" }}>
        <button className="btn btn-ink btn-lg btn-block" type="button" onClick={() => void remove()}>Delete journey</button>
        {/* A choice that cannot be undone starts on Cancel. */}
        <button className="btn btn-line btn-lg btn-block" type="button" autoFocus onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}
