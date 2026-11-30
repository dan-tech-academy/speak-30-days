"use client";

import { useRef, useState } from "react";
import { Dialog } from "./ui/dialog";
import { profileChanges, trimProfile, type MeProfile } from "./me-view";

const TITLE_STYLE = { fontSize: "19px", lineHeight: "1.3" } as const;

const FIELDS: ReadonlyArray<{ key: keyof MeProfile; label: string; autoComplete?: string }> = [
  { key: "name", label: "Name", autoComplete: "nickname" },
  { key: "work", label: "Work" },
  { key: "audience", label: "Audience" },
  { key: "goal", label: "Goal" },
];

/**
 * The speaker profile dialog of MeEditProfile and DeskMeEditProfile: Name, Work, Audience and Goal of the
 * profile all journeys share. Save sends only the fields that changed (PATCH /api/persona) and then calls
 * `onSaved` with the values as stored; with nothing changed it calls `onSaved` at once. A save that fails
 * leaves the dialog open with no message, as the design draws none. Render it only while it is open.
 */
export function MeProfileDialog({
  profile,
  center,
  onClose,
  onSaved,
}: {
  /** The profile as saved, which the fields start from. */
  profile: MeProfile;
  /** In the middle of a large screen; at the bottom otherwise, as on a phone. */
  center: boolean;
  /** Cancel and Escape. */
  onClose: () => void;
  /** Called with the saved profile; the caller closes the dialog. */
  onSaved: (profile: MeProfile) => void;
}) {
  const [values, setValues] = useState(profile);
  const saving = useRef(false);

  async function save() {
    if (saving.current) return;
    const changes = profileChanges(profile, values);
    if (!changes) {
      onSaved(profile);
      return;
    }
    saving.current = true;
    try {
      const response = await fetch("/api/persona", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(changes),
      });
      if (!response.ok) throw new Error(`PATCH /api/persona answered ${response.status}`);
      onSaved(trimProfile(values));
    } catch (error) {
      console.error("Saving the speaker profile failed", error);
    } finally {
      saving.current = false;
    }
  }

  return (
    <Dialog onClose={onClose} labelledBy="pf-title" center={center}>
      <h2 id="pf-title" className="display" style={TITLE_STYLE}>Speaker profile</h2>
      <div className="stack" style={{ "--gap": "14px" }}>
        {FIELDS.map(({ key, label, autoComplete }) => (
          <div key={key} className="field">
            <label className="field-label" htmlFor={`pf-${key}`}>{label}</label>
            <input
              className="input"
              id={`pf-${key}`}
              name={key}
              type="text"
              autoComplete={autoComplete}
              value={values[key]}
              onChange={(event) => {
                const value = event.target.value;
                setValues((current) => ({ ...current, [key]: value }));
              }}
            />
          </div>
        ))}
      </div>
      <div className="stack" style={{ "--gap": "10px" }}>
        <button className="btn btn-air btn-lg btn-block" type="button" onClick={() => void save()}>Save</button>
        <button className="btn btn-line btn-lg btn-block" type="button" onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}
