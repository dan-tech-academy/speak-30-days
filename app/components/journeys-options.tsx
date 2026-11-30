"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { MoreIcon } from "./ui/icons";
import { JourneyDialogs, type DialogJourney, type JourneyDialogStep } from "./journey-dialogs";

/**
 * The quiet three-dot button of a journey and the dialogs it opens (see JourneyDialogs). The dialogs
 * are rendered at the end of the screen root, as on the artboard, so the overlay covers the window.
 */
export function JourneyOptions({
  journey,
  className,
  center = false,
  afterDelete,
}: {
  journey: DialogJourney;
  /** The button's classes, as each artboard draws it. */
  className: string;
  /** Centred dialogs, as on a large screen; at the bottom otherwise, as on a phone. */
  center?: boolean;
  /** "refresh" reloads the current list; "list" leaves the deleted journey's screen for Journeys. */
  afterDelete: "refresh" | "list";
}) {
  const [step, setStep] = useState<JourneyDialogStep | null>(null);
  const [root, setRoot] = useState<Element | null>(null);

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
      {step && root && createPortal(
        <JourneyDialogs
          journey={journey}
          step={step}
          onStep={setStep}
          onClose={() => setStep(null)}
          center={center}
          afterDelete={afterDelete}
        />,
        root,
      )}
    </>
  );
}
