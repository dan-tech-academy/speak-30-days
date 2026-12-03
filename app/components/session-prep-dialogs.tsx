"use client";

import Link from "./ui/link";
import { Dialog } from "./ui/dialog";
import type { DayState } from "@/lib/progress";
import type { Layout } from "./session-prep-script";
import { lockedDayNote, takesKeepLine } from "./session-prep-view";

const TITLE_STYLE = { fontSize: "19px", lineHeight: "1.3", textWrap: "pretty" } as const;

/** The ids of a dialog's title and note: "ps-" on the phone, "dp-" on a large screen, as the boards name them. */
const ids = (layout: Layout, name: string) => {
  const prefix = layout === "phone" ? "ps" : "dp";
  return { title: `${prefix}-${name}-title`, note: `${prefix}-${name}-note` };
};

/**
 * Rewrite's question (PrepScriptRewrite): it replaces the script, so it is an alert dialog that starts on
 * "Keep it"; on a day with takes it adds that they keep their script.
 */
export function RewriteDialog({ layout, takeCount, onRewrite, onClose }: {
  layout: Layout;
  takeCount: number;
  onRewrite: () => void;
  onClose: () => void;
}) {
  const id = ids(layout, "rw");
  const takes = takesKeepLine(takeCount);
  return (
    <Dialog onClose={onClose} role="alertdialog" labelledBy={id.title} describedBy={id.note} center={layout === "desk"}>
      <div className="stack" style={{ "--gap": "8px" }}>
        <h2 id={id.title} className="display" style={TITLE_STYLE}>Rewrite the script?</h2>
        <div id={id.note} className="stack" style={{ "--gap": "8px" }}>
          <p className="muted">AI writes a new script on the same topic and replaces this one.</p>
          {takes && <p className="muted">{takes}</p>}
        </div>
      </div>
      <div className="stack" style={{ "--gap": "10px" }}>
        <button className="btn btn-ink btn-lg btn-block" type="button" onClick={onRewrite}>Rewrite</button>
        <button className="btn btn-line btn-lg btn-block" type="button" autoFocus onClick={onClose}>Keep it</button>
      </div>
    </Dialog>
  );
}

/**
 * Record on a Free day that is not open yet (PrepLockedFreeDialog): Go Pro, the day to record now when
 * there is one, and Not now.
 */
export function LockedDayDialog({ layout, journeyId, dayNumber, dayState, openDayNumber, onClose }: {
  layout: Layout;
  journeyId: string;
  dayNumber: number;
  dayState: DayState;
  /** The day open now; null when today's day is already recorded. */
  openDayNumber: number | null;
  onClose: () => void;
}) {
  const id = ids(layout, "pro");
  return (
    <Dialog onClose={onClose} labelledBy={id.title} describedBy={id.note} center={layout === "desk"}>
      <div className="stack" style={{ "--gap": "8px" }}>
        <h2 id={id.title} className="display" style={TITLE_STYLE}>{`Record Day ${dayNumber} now with Pro`}</h2>
        <p id={id.note} className="muted">{lockedDayNote(dayNumber, dayState)}</p>
      </div>
      <div className="stack" style={{ "--gap": "10px" }}>
        <Link className="btn btn-air btn-lg btn-block" href="/pro">Go Pro</Link>
        {openDayNumber !== null && (
          <Link className="btn btn-line btn-lg btn-block" href={`/journeys/${journeyId}/day/${openDayNumber}/prep`}>
            {`Record Day ${openDayNumber}`}
          </Link>
        )}
        <button className="btn btn-quiet btn-lg btn-block" type="button" onClick={onClose}>Not now</button>
      </div>
    </Dialog>
  );
}
