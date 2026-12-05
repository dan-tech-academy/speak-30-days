"use client";

import Link from "./ui/link";
import { useState, type MouseEvent } from "react";
import { JOURNEY_GOAL_KEYS, JOURNEY_GOALS, type JourneyGoal } from "@/lib/journey-rules";
import { setupBar, stepPath, type JourneyFlow } from "@/lib/onboarding-flow";
import { useJourneyDraft } from "./onboarding-draft";
import { byWidth, SetupPhoneTop, SetupTop, useWideLayout } from "./onboarding-layout";
import { shakeStyle } from "./motion";
import { RevealText } from "./reveal-text";
import { CheckIcon } from "./ui/icons";

const QUESTION = "What do you want to be on camera for?";

/**
 * OnbGoalMore and DeskOnbGoalMore, and NewGoal for a later journey (its large screen follows DeskNewSetup's
 * bar): what the person wants to be on camera for, one or more of the seven goals.
 */
export function OnbGoalScreen({ flow }: { flow: JourneyFlow }) {
  const wide = useWideLayout();
  const { draft, update } = useJourneyDraft();
  const goals = draft.goals;
  const next = stepPath(flow, flow === "first" ? "about" : "setup");
  const bar = setupBar(flow, "goal");
  // Continues without a goal: each one shakes the goals once more.
  const [refusals, setRefusals] = useState(0);

  function toggle(goal: JourneyGoal) {
    const on = goals.includes(goal);
    update({ goals: JOURNEY_GOAL_KEYS.filter((key) => (key === goal ? !on : goals.includes(key))) });
  }

  function onContinue(event: MouseEvent<HTMLAnchorElement>) {
    // A journey needs a goal; without one the screen stays (its hint is not drawn).
    if (goals.length) return;
    event.preventDefault();
    setRefusals((count) => count + 1);
    event.currentTarget.closest(".s30")?.querySelector<HTMLButtonElement>(".option")?.focus();
  }

  // Continue catches the light once there is a goal to go on with.
  const continueClass = goals.length ? "btn btn-air btn-lg btn-block m-sheen" : "btn btn-air btn-lg btn-block";

  const options = (
    <div className="stack" style={{ "--gap": "10px", ...shakeStyle(refusals) }} role="group" aria-label="Your goal">
      {JOURNEY_GOAL_KEYS.map((goal) => {
        const on = goals.includes(goal);
        return (
          <button
            key={goal}
            className={on ? "option is-on" : "option"}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(goal)}
          >
            <span className="box"><CheckIcon className="is-s" /></span>
            <span className="strong">{JOURNEY_GOALS[goal]}</span>
          </button>
        );
      })}
    </div>
  );

  const phone = (
    <div className="s30 phone only-phone">
      <SetupPhoneTop bar={bar} />

      <main className="screen" style={{ "--gap": "24px", paddingTop: "30px" }}>
        <div className="stack" style={{ "--gap": "10px" }}>
          <h1 className="display d-l"><RevealText text={QUESTION} /></h1>
          <p className="hint">Pick one or more.</p>
        </div>
        {options}
      </main>

      <div className="dock m-dock">
        <Link className={continueClass} href={next} onClick={onContinue}>Continue</Link>
      </div>
    </div>
  );

  // The large screen: the question on the left; the answers and the action after them on the right.
  const desk = (
    <div className="s30 only-desk">
      <div className="ob-page">
        <SetupTop bar={bar} />

        <main className="a-main ob-main">
          <div className="a-cols ob-cols">
            <div className="stack ob-head" style={{ "--gap": "10px" }}>
              <h1 className="display ob-title"><RevealText text={QUESTION} /></h1>
              <p className="hint">Pick one or more.</p>
            </div>

            <div className="stack" style={{ "--gap": "24px" }}>
              {options}
              <Link className={continueClass} href={next} onClick={onContinue}>Continue</Link>
            </div>
          </div>
        </main>
      </div>
    </div>
  );

  return byWidth(wide, phone, desk);
}
