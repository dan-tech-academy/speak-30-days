"use client";

import { useRef, useState } from "react";
import { Dialog } from "./ui/dialog";
import { ErrorLine } from "./ui/error-line";
import { signInAndReturn } from "./pro-billing";
import { Seg } from "./ui/seg";
import { CLOCK_HOURS, toClockTime, toHourOfDay } from "./reminder-time";

const TITLE_STYLE = { fontSize: "19px", lineHeight: "1.3" } as const;

// MeReminderTimeError's line above Save; the no-break spaces keep "try again" on one line.
const NOT_SAVED = "The new time didn’t save. Check your connection, then try again.";

/**
 * "Remind me at": the reminder time dialog of MeReminderTime and DeskMeReminderTime, opened by the time
 * buttons of Me and Done. It picks AM or PM and one of the twelve whole hours, and Save stores the hour
 * of the day with POST /api/preferences, then calls `onSaved`. A save that fails keeps the dialog open
 * on the picked hour, with the line above Save (MeReminderTimeError). The tile sits at the bottom, as on
 * a phone, or in the middle with `center`, as on a large screen. Render it only while it is open.
 */
export function ReminderTimeDialog({
  hour,
  center = false,
  onClose,
  onSaved,
}: {
  /** The saved reminder hour, 0 to 23, in the account's time zone. */
  hour: number;
  center?: boolean;
  /** Cancel and Escape. */
  onClose: () => void;
  /** Called with the hour once the server has saved it; the caller closes the dialog. */
  onSaved: (hour: number) => void;
}) {
  const [time, setTime] = useState(() => toClockTime(hour));
  // The saves that failed. The line is keyed by the count, so a failed retry draws it afresh and a
  // screen reader announces it again.
  const [failures, setFailures] = useState(0);
  const saving = useRef(false);
  // Shown on Save while the new time is sent.
  const [busy, setBusy] = useState(false);

  async function save() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    let leaving = false;
    const next = toHourOfDay(time);
    try {
      const response = await fetch("/api/preferences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reminder_hour: next }),
      });
      // An ended session cannot save by trying again: sign in and come back, as rename does.
      if (response.status === 401) {
        leaving = true;
        signInAndReturn(window.location.pathname);
        return;
      }
      if (!response.ok) throw new Error(`POST /api/preferences answered ${response.status}`);
      onSaved(next);
    } catch (error) {
      console.error("Saving the reminder time failed", error);
      setFailures((count) => count + 1);
    } finally {
      saving.current = false;
      // Save keeps its spinner while the window leaves to sign in.
      if (!leaving) setBusy(false);
    }
  }

  return (
    <Dialog onClose={onClose} labelledBy="rt-title" center={center}>
      <h2 id="rt-title" className="display" style={TITLE_STYLE}>Remind me at</h2>
      <div className="stack" style={{ "--gap": "12px" }}>
        <Seg
          options={[
            { value: "am", label: "AM" },
            { value: "pm", label: "PM" },
          ]}
          value={time.pm ? "pm" : "am"}
          onChange={(half) => setTime((current) => ({ ...current, pm: half === "pm" }))}
          label="AM or PM"
        />
        {/* The hours ripple in, and again when AM or PM is chosen: the twelve keys now name other hours. */}
        <div key={time.pm ? "pm" : "am"} className="scale rt-hours" role="group" aria-label="Hour">
          {CLOCK_HOURS.map((clockHour, index) => {
            const on = clockHour === time.hour;
            return (
              <button
                key={clockHour}
                className={on ? "is-on" : undefined}
                style={{ "--i": index }}
                type="button"
                aria-pressed={on}
                onClick={() => setTime((current) => ({ ...current, hour: clockHour }))}
              >
                {`${clockHour}:00`}
              </button>
            );
          })}
        </div>
      </div>
      {failures > 0 && <ErrorLine key={failures}>{NOT_SAVED}</ErrorLine>}
      <div className="stack" style={{ "--gap": "10px" }}>
        <button className="btn btn-air btn-lg btn-block" type="button" aria-busy={busy || undefined} onClick={() => void save()}>Save</button>
        <button className="btn btn-line btn-lg btn-block" type="button" onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}
