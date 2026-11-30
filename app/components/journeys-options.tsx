"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Dialog } from "./ui/dialog";
import { MoreIcon } from "./ui/icons";

type Step = "options" | "delete";

/**
 * The quiet three-dot button of a journey and the dialogs it opens, as drawn on Main: the choices
 * "Rename", "Delete journey" and "Cancel", then the confirmation of the delete. The dialogs are
 * rendered at the end of the screen root, as on the artboard, so the overlay covers the window.
 */
export function JourneyOptions({
  journey,
  deleteNote,
  className,
  center = false,
  afterDelete,
}: {
  journey: { id: string; name: string };
  /** "Its 12 takes are deleted too. This can’t be undone." */
  deleteNote: string;
  /** The button's classes, as each artboard draws it. */
  className: string;
  /** Centred dialogs, as on a large screen; at the bottom otherwise, as on a phone. */
  center?: boolean;
  /** "refresh" reloads the current list; "list" leaves the deleted journey's screen for Journeys. */
  afterDelete: "refresh" | "list";
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step | null>(null);
  const [root, setRoot] = useState<Element | null>(null);
  const [deleting, setDeleting] = useState(false);

  const close = () => setStep(null);

  async function deleteJourney() {
    if (deleting) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/journeys/${encodeURIComponent(journey.id)}`, { method: "DELETE" });
      // A journey that is already gone counts as deleted. Any other failure keeps the confirmation
      // open so the delete can be tried again (the route is safe to retry).
      if (!response.ok && response.status !== 404) return;
      setStep(null);
      if (afterDelete === "list") router.replace("/journeys");
      else router.refresh();
    } catch {
      // Offline or interrupted: the confirmation stays open for another try.
    } finally {
      setDeleting(false);
    }
  }

  const dialog = step === "options"
    ? (
      <Dialog key="options" onClose={close} labelledBy="opt-title" center={center}>
        <h2 id="opt-title" className="display" style={{ fontSize: "19px", lineHeight: "1.3", textWrap: "pretty" }}>{journey.name}</h2>
        <div className="stack" style={{ "--gap": "10px" }}>
          {/* Renaming has no approved screen yet; the choice closes the dialog, as on the artboard. */}
          <button className="btn btn-line btn-lg btn-block" type="button" onClick={close}>Rename</button>
          <button className="btn btn-line btn-lg btn-block" type="button" onClick={() => setStep("delete")}>Delete journey</button>
          <button className="btn btn-quiet btn-lg btn-block" type="button" onClick={close}>Cancel</button>
        </div>
      </Dialog>
    )
    : step === "delete"
      ? (
        <Dialog key="delete" onClose={close} role="alertdialog" labelledBy="del-title" describedBy="del-note" center={center}>
          <div className="stack" style={{ "--gap": "8px" }}>
            <h2 id="del-title" className="display" style={{ fontSize: "19px", lineHeight: "1.3", textWrap: "pretty" }}>{`Delete ${journey.name}?`}</h2>
            <p id="del-note" className="muted">{deleteNote}</p>
          </div>
          <div className="stack" style={{ "--gap": "10px" }}>
            <button className="btn btn-ink btn-lg btn-block" type="button" disabled={deleting} onClick={() => void deleteJourney()}>Delete journey</button>
            <button className="btn btn-line btn-lg btn-block" type="button" autoFocus onClick={close}>Cancel</button>
          </div>
        </Dialog>
      )
      : null;

  return (
    <>
      <button
        className={className}
        type="button"
        aria-haspopup="dialog"
        aria-label={`Options for ${journey.name}`}
        onClick={(event) => {
          setRoot(event.currentTarget.closest(".s30"));
          setStep("options");
        }}
      >
        <MoreIcon />
      </button>
      {dialog && root && createPortal(dialog, root)}
    </>
  );
}
