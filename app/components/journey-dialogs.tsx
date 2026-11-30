"use client";

import { useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Dialog } from "./ui/dialog";
import { deleteNoteParts } from "./journeys-text";

export type JourneyDialogStep = "options" | "delete";

/** What the dialogs say about a journey. */
export type DialogJourney = { id: string; name: string; takes: number };

const TITLE_STYLE = { fontSize: "19px", lineHeight: "1.3", textWrap: "pretty" } as const;

/**
 * The dialog of choices behind a journey's three dots and the delete confirmation it leads to, as drawn
 * on MainMenu and MainDelete, and centred on DeskTodayMenu and DeskTodayDelete. Today and Journeys
 * open them from their own buttons.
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
  /** "refresh" reloads the current screen; "list" leaves the deleted journey's own screen for Journeys. */
  afterDelete?: "refresh" | "list";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const deleting = useRef(false);
  const [noteBefore, noteCount, noteAfter] = deleteNoteParts(journey.takes);

  async function remove() {
    if (deleting.current) return;
    deleting.current = true;
    try {
      const response = await fetch(`/api/journeys/${encodeURIComponent(journey.id)}`, { method: "DELETE" });
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      // A journey that is already gone (deleted in another tab) is what the person asked for.
      if (!response.ok && response.status !== 404) throw new Error(`DELETE /api/journeys/${journey.id} answered ${response.status}`);
      onClose();
      if (afterDelete === "list") router.replace("/journeys");
      else router.refresh();
    } catch (error) {
      // The design draws no failure state: the confirmation stays open, and the route is safe to retry.
      console.error("Deleting the journey failed", error);
    } finally {
      deleting.current = false;
    }
  }

  if (step === "options") {
    return (
      <Dialog key="options" onClose={onClose} labelledBy="opt-title" center={center}>
        <h2 id="opt-title" className="display" style={TITLE_STYLE}>{journey.name}</h2>
        <div className="stack" style={{ "--gap": "10px" }}>
          {/* The rename dialog waits for the owner's approval; until then the choice closes this one, as on the artboards. */}
          <button className="btn btn-line btn-lg btn-block" type="button" onClick={onClose}>Rename</button>
          <button className="btn btn-line btn-lg btn-block" type="button" onClick={() => onStep("delete")}>Delete journey</button>
          <button className="btn btn-quiet btn-lg btn-block" type="button" onClick={onClose}>Cancel</button>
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
