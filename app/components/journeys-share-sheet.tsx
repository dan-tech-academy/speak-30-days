"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Dialog } from "./ui/dialog";
import { DownloadIcon, ShareIcon } from "./ui/icons";
import { shareCardImage } from "./journeys-share-image";

type Layout = "phone" | "desk";

/** The classes of the preview: a 320 by 400 window on the phone (CompleteShare), 396 by 495 on a large screen (DeskCompleteShare). */
const PREVIEW: Record<Layout, { shot: string; scale: string }> = {
  phone: { shot: "cs-shot", scale: "cs-scale" },
  desk: { shot: "dcs-shot", scale: "dcs-scale" },
};

/** Where the sheet is drawn, as on the boards: at the end of the phone screen, or of the large-screen page. */
const ROOT: Record<Layout, string> = { phone: ".s30", desk: ".dcp-page" };

/**
 * "Make a share card" on Complete and the sheet it opens: a live preview of the card with "Save image",
 * "Share" and "Cancel" (CompleteShare); a centred dialog on a large screen (DeskCompleteShare).
 */
export function ShareCardSheet({
  layout,
  card,
  description,
  fileName,
}: {
  layout: Layout;
  /** The card itself (ShareCardScreen), rendered by the server. */
  card: ReactNode;
  /** What the preview says to assistive technology ("Share card: 30 of 30 days, …"). */
  description: string;
  /** The PNG's file name. */
  fileName: string;
}) {
  const [root, setRoot] = useState<Element | null>(null);
  return (
    <>
      <button
        className="btn btn-air btn-lg btn-block"
        type="button"
        aria-haspopup="dialog"
        onClick={(event) => setRoot(event.currentTarget.closest(ROOT[layout]))}
      >
        <ShareIcon />
        Make a share card
      </button>
      {root && createPortal(
        <ShareCardDialog layout={layout} card={card} description={description} fileName={fileName} onClose={() => setRoot(null)} />,
        root,
      )}
    </>
  );
}

/** Saves the image through a download link. */
function download(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // The download reads the object URL after this task; it is released once the save has surely begun.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Whether this browser can hand the image to the system's share sheet. */
function canShareFile(file: File): boolean {
  return typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
}

function ShareCardDialog({
  layout,
  card,
  description,
  fileName,
  onClose,
}: {
  layout: Layout;
  card: ReactNode;
  description: string;
  fileName: string;
  onClose: () => void;
}) {
  const scaleRef = useRef<HTMLSpanElement>(null);
  const pending = useRef<Promise<File> | null>(null);
  const ready = useRef<File | null>(null);
  // One save or share at a time: a double tap neither saves twice nor turns a share into a save.
  const busy = useRef(false);

  /** The card's PNG, drawn once per opening; a failed drawing is tried again on the next action. */
  function image(): Promise<File> {
    if (ready.current) return Promise.resolve(ready.current);
    if (!pending.current) {
      const element = scaleRef.current?.firstElementChild;
      const drawing = element instanceof HTMLElement
        ? shareCardImage(element).then((blob) => new File([blob], fileName, { type: "image/png" }))
        : Promise.reject(new Error("The share card preview is missing"));
      pending.current = drawing;
      drawing.then(
        (file) => {
          if (pending.current === drawing) ready.current = file;
        },
        () => {
          if (pending.current === drawing) pending.current = null;
        },
      );
    }
    return pending.current;
  }

  // Draw the image as the sheet opens, so "Share" can hand it over while the tap still counts as the
  // person's. Once per opening: the card does not change while the sheet is open.
  useEffect(() => {
    image().catch((error: unknown) => console.error("Drawing the share card failed", error));
    return () => {
      pending.current = null;
      ready.current = null;
    };
  }, []);

  async function save() {
    if (busy.current) return;
    busy.current = true;
    try {
      download(await image());
    } catch (error) {
      // No board draws a failed save: the sheet stays open and the person can try again.
      console.error("Saving the share card failed", error);
    } finally {
      busy.current = false;
    }
  }

  async function share() {
    if (busy.current) return;
    busy.current = true;
    try {
      await shareOrSave();
    } finally {
      busy.current = false;
    }
  }

  async function shareOrSave() {
    let file: File;
    try {
      file = ready.current ?? (await image());
    } catch (error) {
      console.error("Drawing the share card failed", error);
      return;
    }
    if (canShareFile(file)) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (error) {
        // The person closed the system's share sheet, or one is already open.
        if (error instanceof DOMException && (error.name === "AbortError" || error.name === "InvalidStateError")) return;
        console.error("Sharing the share card failed; saving it instead", error);
      }
    }
    // Where the browser cannot share an image, "Share" saves it, so it can be shared from the device.
    download(file);
  }

  const preview = PREVIEW[layout];
  return (
    <Dialog label="Share card" center={layout === "desk"} onClose={onClose}>
      <span className={preview.shot} role="img" aria-label={description}>
        <span ref={scaleRef} className={preview.scale} aria-hidden="true">{card}</span>
      </span>
      <div className="stack" style={{ "--gap": "10px" }}>
        <button className="btn btn-air btn-lg btn-block" type="button" onClick={save}><DownloadIcon />Save image</button>
        <button className="btn btn-line btn-lg btn-block" type="button" onClick={share}><ShareIcon />Share</button>
        <button className="btn btn-quiet btn-lg btn-block" type="button" onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}
