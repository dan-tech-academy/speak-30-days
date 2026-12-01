"use client";

import { useRef, useState } from "react";
import { Dialog } from "./ui/dialog";
import { ErrorLine } from "./ui/error-line";
import { signInAndReturn } from "./pro-billing";
import { clearedProfileFields, emptyFieldMessage, PROFILE_FIELDS, profileChanges, trimProfile, type MeProfile } from "./me-view";

const TITLE_STYLE = { fontSize: "19px", lineHeight: "1.3" } as const;

// MeEditProfileError's line above Save; the no-break spaces keep "try again" on one line.
const NOT_SAVED = "Your profile didn’t save. Check your connection, then try again.";

/**
 * The speaker profile dialog of MeEditProfile and DeskMeEditProfile: Name, Work, Audience and Goal of the
 * profile all journeys share. Save sends only the fields that changed (PATCH /api/persona) and then calls
 * `onSaved` with the values as stored; with nothing changed it calls `onSaved` at once. A cleared field
 * is not sent: the line under it asks for it until the person types in it (MeEditProfileError, empty).
 * A save that fails keeps the dialog open with the line above Save (MeEditProfileError, failed). Render
 * it only while it is open.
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
  const [cleared, setCleared] = useState<ReadonlyArray<keyof MeProfile>>([]);
  const [failed, setFailed] = useState(false);
  // Counts the Saves that ended with a line. The lines are keyed by it, so a Save that ends with the
  // same line draws it afresh and a screen reader announces it again.
  const [attempt, setAttempt] = useState(0);
  const saving = useRef(false);
  // Shown on Save while the changes are sent.
  const [busy, setBusy] = useState(false);

  async function save() {
    if (saving.current) return;
    const empty = clearedProfileFields(profile, values);
    if (empty.length > 0) {
      setCleared(empty);
      setFailed(false);
      setAttempt((count) => count + 1);
      return;
    }
    const changes = profileChanges(profile, values);
    if (!changes) {
      onSaved(profile);
      return;
    }
    saving.current = true;
    setBusy(true);
    let leaving = false;
    try {
      const response = await fetch("/api/persona", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(changes),
      });
      // An ended session cannot save by trying again: sign in and come back, as rename does.
      if (response.status === 401) {
        leaving = true;
        signInAndReturn(window.location.pathname);
        return;
      }
      if (!response.ok) throw new Error(`PATCH /api/persona answered ${response.status}`);
      onSaved(trimProfile(values));
    } catch (error) {
      console.error("Saving the speaker profile failed", error);
      setFailed(true);
      setAttempt((count) => count + 1);
    } finally {
      saving.current = false;
      // Save keeps its spinner while the window leaves to sign in.
      if (!leaving) setBusy(false);
    }
  }

  return (
    <Dialog onClose={onClose} labelledBy="pf-title" center={center}>
      <h2 id="pf-title" className="display" style={TITLE_STYLE}>Speaker profile</h2>
      <div className="stack" style={{ "--gap": "14px" }}>
        {PROFILE_FIELDS.map(({ key, label, max }) => {
          const id = `pf-${key}`;
          const errorId = `${id}-error`;
          const empty = cleared.includes(key);
          return (
            <div key={key} className="field">
              <label className="field-label" htmlFor={id}>{label}</label>
              <input
                className="input"
                id={id}
                name={key}
                type="text"
                autoComplete={key === "name" ? "nickname" : undefined}
                maxLength={max}
                value={values[key]}
                aria-invalid={empty || undefined}
                aria-describedby={empty ? errorId : undefined}
                onChange={(event) => {
                  const value = event.target.value;
                  setValues((current) => ({ ...current, [key]: value }));
                  if (empty) setCleared((current) => current.filter((field) => field !== key));
                }}
              />
              {empty && <ErrorLine key={attempt} id={errorId}>{emptyFieldMessage(label)}</ErrorLine>}
            </div>
          );
        })}
      </div>
      {failed && <ErrorLine key={attempt}>{NOT_SAVED}</ErrorLine>}
      <div className="stack" style={{ "--gap": "10px" }}>
        <button className="btn btn-air btn-lg btn-block" type="button" aria-busy={busy || undefined} onClick={() => void save()}>Save</button>
        <button className="btn btn-line btn-lg btn-block" type="button" onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}
