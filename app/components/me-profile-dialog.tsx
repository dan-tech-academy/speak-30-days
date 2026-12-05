"use client";

import { useRef, useState, type ChangeEvent } from "react";
import {
  PROFILE_PARTS, profileChanges, profileProblems, trimProfile, type ProfilePart, type ProfileProblem,
} from "@/lib/profile-rules";
import { Dialog } from "./ui/dialog";
import { ErrorLine } from "./ui/error-line";
import { signInAndReturn } from "./pro-billing";
import { PROFILE_FIELDS, problemMessage, refusedProblem, type MeProfile } from "./me-view";

const TITLE_STYLE = { fontSize: "19px", lineHeight: "1.3" } as const;

// MeEditProfileError's line above Save; the no-break spaces keep "try again" on one line.
const NOT_SAVED = "Your profile didn’t save. Check your connection, then try again.";

/** The parts the dialog edits as text. The picks are not drawn yet, so they keep what is stored. */
type TextPart = Exclude<ProfilePart, "audience" | "goal">;
const TEXT_PARTS = PROFILE_PARTS.filter((part): part is TextPart => part !== "audience" && part !== "goal");

/** Parts written over lines: the longer answers, and the lists, an item per line. */
const MULTILINE: ReadonlySet<TextPart> = new Set<TextPart>(["profession", "audience.needs", "story", "belief", "improve"]);

function partText(profile: MeProfile, part: TextPart): string {
  switch (part) {
    case "display_name": return profile.name;
    case "profession": return profile.work;
    case "audience.other": return profile.audience.other;
    case "audience.needs": return profile.audience.needs;
    case "goal.other": return profile.goal.other;
    default: return profile[part];
  }
}

function withPartText(profile: MeProfile, part: TextPart, value: string): MeProfile {
  switch (part) {
    case "display_name": return { ...profile, name: value };
    case "profession": return { ...profile, work: value };
    case "audience.other": return { ...profile, audience: { ...profile.audience, other: value } };
    case "audience.needs": return { ...profile, audience: { ...profile.audience, needs: value } };
    case "goal.other": return { ...profile, goal: { ...profile.goal, other: value } };
    default: return { ...profile, [part]: value };
  }
}

/** The field a problem's line goes under: a group without a pick has it under its Other field. */
function lineAt(problem: ProfileProblem): TextPart {
  if (problem.field === "audience") return "audience.other";
  if (problem.field === "goal") return "goal.other";
  return problem.field;
}

/**
 * The speaker profile dialog of MeEditProfile and DeskMeEditProfile: the profile all journeys share. Save
 * sends only the groups that changed (PATCH /api/persona) and then calls `onSaved` with the values as stored;
 * with nothing changed it calls `onSaved` at once. A group the server would refuse is not sent: the line
 * under its field says why (an emptied field, no pick and no Other, a text over its limit) until the person
 * types in it, and a refusal from the server puts its line there too. Any other failure keeps the dialog
 * open with the line above Save (MeEditProfileError, failed). Render it only while it is open.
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
  const [problems, setProblems] = useState<readonly ProfileProblem[]>([]);
  const [failed, setFailed] = useState(false);
  // Counts the Saves that ended with a line. The lines are keyed by it, so a Save that ends with the
  // same line draws it afresh and a screen reader announces it again.
  const [attempt, setAttempt] = useState(0);
  const saving = useRef(false);
  // Shown on Save while the changes are sent.
  const [busy, setBusy] = useState(false);

  function refuse(found: readonly ProfileProblem[]) {
    setProblems(found);
    setFailed(false);
    setAttempt((count) => count + 1);
  }

  async function save() {
    if (saving.current) return;
    const changes = profileChanges(profile, values);
    if (!changes) {
      onSaved(profile);
      return;
    }
    const found = profileProblems(changes);
    if (found.length > 0) {
      refuse(found);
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
      // A refusal names the field and why, so its line goes under that field, not above Save.
      const refusal = response.status === 400 ? refusedProblem(await response.json().catch(() => null)) : null;
      if (refusal) {
        refuse([refusal]);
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
        {TEXT_PARTS.map((part) => {
          const { label, max } = PROFILE_FIELDS[part];
          const id = `pf-${part.replace(".", "-")}`;
          const errorId = `${id}-error`;
          const problem = problems.find((item) => lineAt(item) === part);
          const field = {
            className: "input",
            id,
            name: part,
            maxLength: max ?? undefined,
            value: partText(values, part),
            "aria-invalid": problem ? true : undefined,
            "aria-describedby": problem ? errorId : undefined,
            onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
              const value = event.target.value;
              setValues((current) => withPartText(current, part, value));
              if (problem) setProblems((current) => current.filter((item) => lineAt(item) !== part));
            },
          };
          return (
            <div key={part} className="field">
              <label className="field-label" htmlFor={id}>{label}</label>
              {MULTILINE.has(part)
                ? <textarea rows={2} {...field}></textarea>
                : <input type="text" autoComplete={part === "display_name" ? "nickname" : undefined} {...field} />}
              {problem && <ErrorLine key={attempt} id={errorId}>{problemMessage(problem)}</ErrorLine>}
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
