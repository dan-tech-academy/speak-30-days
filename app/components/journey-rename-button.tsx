"use client";

import { useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { JourneyDialogs, type DialogJourney } from "./journey-dialogs";

/**
 * A "Rename" button that opens the rename dialog of a journey (MainRename, or centred as on
 * DeskTodayRename), as on the Journey ready screen. The dialog goes at the end of the screen root.
 */
export function JourneyRenameButton({
  journey,
  className,
  style,
  center = false,
}: {
  journey: DialogJourney;
  className: string;
  style?: CSSProperties;
  center?: boolean;
}) {
  const [root, setRoot] = useState<Element | null>(null);
  return (
    <>
      <button
        className={className}
        type="button"
        style={style}
        aria-haspopup="dialog"
        onClick={(event) => setRoot(event.currentTarget.closest(".s30"))}
      >
        Rename
      </button>
      {root && createPortal(
        <JourneyDialogs journey={journey} step="rename" onStep={() => undefined} onClose={() => setRoot(null)} center={center} />,
        root,
      )}
    </>
  );
}
