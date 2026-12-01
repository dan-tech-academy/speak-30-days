"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Dialog } from "./ui/dialog";
import { ErrorLine } from "./ui/error-line";
import { CheckIcon, DownloadIcon, ShareIcon } from "./ui/icons";
import { shareCardImage } from "./journeys-share-image";
import { countUpWithin } from "./motion";

type Layout = "phone" | "desk";
type Action = "save" | "share";

/** The line above the sheet's actions when the image could not be saved or shared. */
const NOT_SAVED = "Couldn't save the image. Please retry.";
/** When the card has landed in the sheet (motion.css, 9o): its image is drawn then. */
const CARD_LANDED_MS = 1500;
/** How long "Save image" says "Saved". */
const SAVED_MS = 1800;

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
        className="btn btn-air btn-lg btn-block m-sheen"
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
  // The action whose image is being drawn or handed over; its button shows the activity indicator.
  const [running, setRunning] = useState<Action | null>(null);
  // The try that failed, while its line shows. Keyed by it, a failed retry draws the line afresh and a
  // screen reader announces it again.
  const [failed, setFailed] = useState<number | null>(null);
  const tries = useRef(0);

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

  // The card's figure counts up as the sheet opens. The image is drawn once the card has landed, so "Share"
  // can hand it over while the tap still counts as the person's; a tap before then draws it at once, the
  // card brought to rest first. Once per opening: the card does not change while the sheet is open.
  useEffect(() => {
    const stopCount = scaleRef.current ? countUpWithin(scaleRef.current) : () => undefined;
    const timer = window.setTimeout(() => {
      image().catch((error: unknown) => console.error("Drawing the share card failed", error));
    }, CARD_LANDED_MS);
    return () => {
      window.clearTimeout(timer);
      stopCount();
      pending.current = null;
      ready.current = null;
    };
  }, []);

  // "Save image" says "Saved", with a check, for a moment after the image has gone to the downloads.
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!saved) return undefined;
    const timer = window.setTimeout(() => setSaved(false), SAVED_MS);
    return () => window.clearTimeout(timer);
  }, [saved]);

  /**
   * Saves or shares, one at a time, the button busy while the image is drawn or handed over. A new try
   * takes the last one's line away; a failure keeps the sheet open with its line above the actions.
   */
  async function run(action: Action) {
    if (busy.current) return;
    busy.current = true;
    tries.current += 1;
    const attempt = tries.current;
    setRunning(action);
    setFailed(null);
    try {
      // Called at once, so a share hands over an image drawn as the sheet opened while the tap still counts.
      await (action === "save" ? save() : shareOrSave());
    } catch (error) {
      console.error(action === "save" ? "Saving the share card failed" : "Sharing the share card failed", error);
      setFailed(attempt);
    } finally {
      busy.current = false;
      setRunning(null);
    }
  }

  async function save() {
    download(await image());
    setSaved(true);
  }

  async function shareOrSave() {
    const file = ready.current ?? (await image());
    if (canShareFile(file)) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (error) {
        // The person closed the system's share sheet, or one is already open: nothing failed.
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
      {/* Right above the actions, which try again. */}
      {failed !== null && <ErrorLine key={failed}>{NOT_SAVED}</ErrorLine>}
      <div className="stack" style={{ "--gap": "10px" }}>
        <button className="btn btn-air btn-lg btn-block" type="button" aria-busy={running === "save" || undefined} onClick={() => void run("save")}>
          {saved ? <CheckIcon /> : <DownloadIcon />}
          <span key={saved ? "saved" : "save"} className="m-roll">{saved ? "Saved" : "Save image"}</span>
        </button>
        <button className="btn btn-line btn-lg btn-block" type="button" aria-busy={running === "share" || undefined} onClick={() => void run("share")}>
          <ShareIcon />Share
        </button>
        <button className="btn btn-quiet btn-lg btn-block" type="button" onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}
