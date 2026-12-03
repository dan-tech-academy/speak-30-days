"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { copyLeavingDialog, playLeavingDialog } from "../motion";

const TILE = ".confirm-tile";
const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/** Where each open dialog sends focus back to, so a dialog opened from another one inherits it. */
const returnTargets = new WeakMap<Element, Element>();

function returnTargetFor(active: Element | null): Element | null {
  const openerTile = active?.closest(TILE);
  return openerTile ? (returnTargets.get(openerTile) ?? null) : active;
}

/** The focusable elements of a tile that are rendered; the tile of a layout the window hides has none. */
function focusableIn(tile: HTMLElement): HTMLElement[] {
  return Array.from(tile.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((element) => element.getClientRects().length > 0);
}

/**
 * The dialog's accessible name: the id of its title, or, for a dialog drawn without a title (the
 * share card sheet), the name itself.
 */
type DialogName = { labelledBy: string; label?: undefined } | { label: string; labelledBy?: undefined };

/**
 * The dialog of the artboards: the `.confirm` overlay with its `.confirm-tile`. The tile sits at
 * the bottom, as on a phone, or in the middle with `center`, as on a large screen.
 * Render it only while it is open. It moves focus into the tile (onto a control marked
 * `autoFocus`, else the first one), keeps Tab inside the tile, calls `onClose` on Escape, and
 * gives focus back to the element that opened it. A dialog opened from another dialog, such as
 * the confirmation after "Delete journey", gives focus back to the first dialog's opener.
 * It rises in with the motion layer's CSS and leaves by playing the same motion in reverse on a copy,
 * since the dialog itself is gone once its parent stops rendering it.
 */
export function Dialog({
  onClose,
  role = "dialog",
  labelledBy,
  label,
  describedBy,
  center = false,
  tileClassName,
  children,
}: DialogName & {
  onClose: () => void;
  /** "alertdialog" when the choice cannot be undone. */
  role?: "dialog" | "alertdialog";
  /** Id of the line that states the consequence, if there is one. */
  describedBy?: string;
  center?: boolean;
  /** Classes of the tile besides "confirm-tile", such as the coach sheet's "ps-sheet". */
  tileClassName?: string;
  children: ReactNode;
}) {
  const tileRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return undefined;
    return () => {
      // A layout cleanup runs while the dialog is still on the page, so the copy shows it as it was.
      const copy = copyLeavingDialog(overlay);
      if (!copy) return;
      // A development re-run of the effect keeps the dialog; only a real close leaves it detached.
      queueMicrotask(() => {
        if (!overlay.isConnected) playLeavingDialog(copy);
      });
    };
  }, []);
  // Read while rendering, before React moves focus onto an `autoFocus` control inside the tile.
  const [returnTo] = useState<Element | null>(() =>
    typeof document === "undefined" ? null : returnTargetFor(document.activeElement),
  );
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const tile = tileRef.current;
    if (!tile) return undefined;
    if (returnTo) returnTargets.set(tile, returnTo);
    if (!tile.contains(document.activeElement)) focusableIn(tile)[0]?.focus();

    function onKeyDown(event: KeyboardEvent) {
      // A dialog inside a layout the window hides leaves the keys to the one that is shown.
      if (!tile || event.defaultPrevented || tile.getClientRects().length === 0) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusableIn(tile);
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const inside = active !== null && tile.contains(active);
      if (event.shiftKey && (!inside || active === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (!inside || active === last)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      // Only a real close detaches the tile; a development re-run of this effect keeps focus where it is.
      if (tile.isConnected) return;
      // A dialog that opened in this one's place already holds focus.
      if (document.activeElement?.closest(TILE)) return;
      if (returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus();
    };
  }, [returnTo]);

  return (
    <div
      ref={overlayRef}
      className={center ? "confirm is-center" : "confirm"}
      role={role}
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-label={label}
      aria-describedby={describedBy}
    >
      <div ref={tileRef} className={tileClassName ? `confirm-tile ${tileClassName}` : "confirm-tile"}>
        {children}
      </div>
    </div>
  );
}
