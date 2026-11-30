// Placeholder: group 6 owns this file; its version replaces this one at merge.
"use client";

import { useRef, useState } from "react";
import { formatHour } from "@/lib/format";
import { Dialog } from "./ui/dialog";

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

/**
 * The reminder time dialog, opened from the time button of the reminder row. It saves `reminder_hour`
 * itself (`POST /api/preferences`) and reports the saved hour through `onSaved`. `center` puts it in
 * the middle of a large screen; otherwise it sits at the bottom, as on a phone.
 */
export function ReminderTimeDialog({
  hour,
  center,
  onClose,
  onSaved,
}: {
  hour: number;
  center: boolean;
  onClose: () => void;
  onSaved: (hour: number) => void;
}) {
  const [picked, setPicked] = useState(hour);
  const saving = useRef(false);

  async function save() {
    if (saving.current) return;
    saving.current = true;
    try {
      const response = await fetch("/api/preferences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reminder_hour: picked }),
      });
      if (!response.ok) throw new Error(`POST /api/preferences answered ${response.status}`);
      onSaved(picked);
    } catch (error) {
      console.error("Saving the reminder time failed", error);
    } finally {
      saving.current = false;
    }
  }

  return (
    <Dialog onClose={onClose} labelledBy="rt-title" center={center}>
      <h2 id="rt-title" className="display" style={{ fontSize: "19px", lineHeight: "1.3" }}>Remind me at</h2>
      <select className="input" aria-labelledby="rt-title" value={picked} onChange={(event) => setPicked(Number(event.target.value))}>
        {HOURS.map((option) => <option key={option} value={option}>{formatHour(option)}</option>)}
      </select>
      <div className="stack" style={{ "--gap": "10px" }}>
        <button className="btn btn-air btn-lg btn-block" type="button" onClick={() => void save()}>Save</button>
        <button className="btn btn-line btn-lg btn-block" type="button" onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}
