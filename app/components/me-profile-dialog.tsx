"use client";

import { useEffect, useRef, useState } from "react";
import { JOURNEY_GOAL_KEYS, JOURNEY_GOALS } from "@/lib/journey-rules";
import {
  AUDIENCE_KEYS, AUDIENCES, MAX_PROFILE_NAME_LENGTH, MAX_PROFILE_TEXT_LENGTH, profileChanges, profileProblems, trimProfile,
  type ProfilePart, type ProfileProblem,
} from "@/lib/profile-rules";
import { Dialog } from "./ui/dialog";
import { ErrorLine } from "./ui/error-line";
import { GrowText } from "./ui/grow-text";
import { Picks } from "./ui/picks";
import { signInAndReturn } from "./pro-billing";
import { PROFILE_FIELDS, problemMessage, refusedProblem, type MeProfile } from "./me-view";

const TITLE_STYLE = { fontSize: "19px", lineHeight: "1.3" } as const;

// MeProfileEditError's line above Save; the no-break spaces keep "try again" on one line.
const NOT_SAVED = "Your profile didn’t save. Check your connection, then try again.";

/** Where a line can show: under a field, or under a group's picks and its Other field. */
type Place = Exclude<ProfilePart, "audience.other" | "goal.other">;

/** The parts written in a text box that grows. */
type TextPart = "profession" | "audience.needs" | "story" | "belief" | "improve";

/** The boards' id of each place's field, or of the group whose label and Other field take theirs from it. */
const IDS: Record<Place, string> = {
  display_name: "pf-name",
  profession: "pf-work",
  audience: "pf-audience",
  "audience.needs": "pf-needs",
  goal: "pf-goal",
  story: "pf-story",
  belief: "pf-belief",
  improve: "pf-improve",
};

/** The boards' name of each text box. */
const NAMES: Record<TextPart, string> = { profession: "work", "audience.needs": "needs", story: "story", belief: "belief", improve: "improve" };

/** The place of a problem's line: a group's Other field has it under the group, as a group without a pick does. */
function placeOf(part: ProfilePart): Place {
  if (part === "audience.other") return "audience";
  if (part === "goal.other") return "goal";
  return part;
}

function textOf(profile: MeProfile, part: TextPart): string {
  switch (part) {
    case "profession": return profile.work;
    case "audience.needs": return profile.audience.needs;
    default: return profile[part];
  }
}

function withText(profile: MeProfile, part: TextPart, value: string): MeProfile {
  switch (part) {
    case "profession": return { ...profile, work: value };
    case "audience.needs": return { ...profile, audience: { ...profile.audience, needs: value } };
    default: return { ...profile, [part]: value };
  }
}

/**
 * The speaker profile dialog of MeProfileEdit and DeskMeProfileEdit: the profile all journeys share. The title
 * stays at the top and Save and Cancel at the foot, while the fields between them scroll (`pf-body`): a sheet that
 * rises near the top on a phone, a dialog about 640 wide in the middle of a large screen. The text boxes grow with
 * their text and show their count near the limit; Audience and Goal are picks with Other.
 *
 * Save sends only the groups that changed (PATCH /api/persona) and then calls `onSaved` with the values as stored;
 * with nothing changed it calls `onSaved` at once. A group the server would refuse is not sent: the line under its
 * field says why (an emptied field, no pick and no Other, a text over its limit) until the person edits it there,
 * and a refusal from the server puts its line there too. The first such field scrolls into view. Any other failure
 * keeps the dialog open with the line above Save (MeProfileEditError, failed). Render it only while it is open.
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
  const body = useRef<HTMLDivElement>(null);

  // Save is pinned under the fields, so the first line a Save puts under one may be out of view.
  useEffect(() => {
    if (attempt === 0) return;
    body.current?.querySelector(".lg-alert")?.closest(".field")?.scrollIntoView({ block: "nearest" });
  }, [attempt]);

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

  /** Edits the profile and takes away the line at the place edited; the next Save checks it again. */
  function edit(place: Place, change: (current: MeProfile) => MeProfile) {
    setValues(change);
    setProblems((current) => {
      const rest = current.filter((problem) => placeOf(problem.field) !== place);
      return rest.length === current.length ? current : rest;
    });
  }

  const problemAt = (place: Place) => problems.find((problem) => placeOf(problem.field) === place);
  const lineId = (place: Place) => `${IDS[place]}-error`;

  function line(place: Place) {
    const problem = problemAt(place);
    return problem && <ErrorLine key={attempt} id={lineId(place)}>{problemMessage(problem)}</ErrorLine>;
  }

  /** What the line under a group of picks is about, for Picks to point the group or the Other field at it. */
  function groupLine(group: "audience" | "goal") {
    const problem = problemAt(group);
    return problem && { id: lineId(group), about: problem.field === group ? "picks" as const : "other" as const };
  }

  function textBox(part: TextPart) {
    const invalid = problemAt(part) !== undefined;
    return (
      <div className="field">
        <label className="field-label" htmlFor={IDS[part]}>{PROFILE_FIELDS[part].label}</label>
        <GrowText
          id={IDS[part]}
          name={NAMES[part]}
          maxLength={MAX_PROFILE_TEXT_LENGTH}
          value={textOf(values, part)}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? lineId(part) : undefined}
          onChange={(event) => {
            const value = event.target.value;
            edit(part, (current) => withText(current, part, value));
          }}
        />
        {line(part)}
      </div>
    );
  }

  const nameInvalid = problemAt("display_name") !== undefined;

  return (
    <Dialog onClose={onClose} labelledBy="pf-title" center={center} tileClassName="pf-sheet">
      <h2 id="pf-title" className="display" style={TITLE_STYLE}>Speaker profile</h2>
      <div ref={body} className="pf-body">
        <div className="stack" style={{ "--gap": "14px" }}>
          <div className="field">
            <label className="field-label" htmlFor={IDS.display_name}>{PROFILE_FIELDS.display_name.label}</label>
            <input
              className="input"
              id={IDS.display_name}
              name="name"
              type="text"
              autoComplete="nickname"
              maxLength={MAX_PROFILE_NAME_LENGTH}
              value={values.name}
              aria-invalid={nameInvalid || undefined}
              aria-describedby={nameInvalid ? lineId("display_name") : undefined}
              onChange={(event) => {
                const name = event.target.value;
                edit("display_name", (current) => ({ ...current, name }));
              }}
            />
            {line("display_name")}
          </div>
          {textBox("profession")}
          <div className="field">
            <Picks
              id={IDS.audience}
              name="audience"
              label={PROFILE_FIELDS.audience.label}
              keys={AUDIENCE_KEYS}
              labels={AUDIENCES}
              picks={values.audience.picks}
              onPicks={(picks) => edit("audience", (current) => ({ ...current, audience: { ...current.audience, picks } }))}
              other={values.audience.other}
              onOther={(other) => edit("audience", (current) => ({ ...current, audience: { ...current.audience, other } }))}
              otherLabel={PROFILE_FIELDS["audience.other"].label}
              otherMax={MAX_PROFILE_TEXT_LENGTH}
              line={groupLine("audience")}
            />
            {line("audience")}
          </div>
          {textBox("audience.needs")}
          <div className="field">
            <Picks
              id={IDS.goal}
              name="goal"
              label={PROFILE_FIELDS.goal.label}
              keys={JOURNEY_GOAL_KEYS}
              labels={JOURNEY_GOALS}
              picks={values.goal.picks}
              onPicks={(picks) => edit("goal", (current) => ({ ...current, goal: { ...current.goal, picks } }))}
              other={values.goal.other}
              onOther={(other) => edit("goal", (current) => ({ ...current, goal: { ...current.goal, other } }))}
              otherLabel={PROFILE_FIELDS["goal.other"].label}
              otherMax={MAX_PROFILE_TEXT_LENGTH}
              line={groupLine("goal")}
            />
            {line("goal")}
          </div>
          {textBox("story")}
          {textBox("belief")}
          {textBox("improve")}
        </div>
      </div>
      <div className="stack" style={{ "--gap": "10px" }}>
        {failed && <ErrorLine key={attempt}>{NOT_SAVED}</ErrorLine>}
        <button className="btn btn-air btn-lg btn-block" type="button" aria-busy={busy || undefined} onClick={() => void save()}>Save</button>
        <button className="btn btn-line btn-lg btn-block" type="button" onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}
