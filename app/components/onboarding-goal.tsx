"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { JOURNEY_GOAL_KEYS, JOURNEY_GOALS, type JourneyGoal } from "@/lib/journey-rules";
import { stepPath, type JourneyFlow } from "@/lib/onboarding-flow";
import { useJourneyDraft } from "./onboarding-draft";
import { byWidth, SetupTop, useWideLayout } from "./onboarding-layout";
import { AppBar } from "./ui/app-bar";
import { CheckIcon } from "./ui/icons";
import { Rundown, SETUP_STEPS } from "./ui/rundown";

/** OnbGoal and DeskOnbGoal: what the person wants to be on camera for, one or more goals. */
export function OnbGoalScreen({ flow }: { flow: JourneyFlow }) {
  const wide = useWideLayout();
  const { draft, update } = useJourneyDraft();
  const goals = draft.goals;
  const next = stepPath(flow, flow === "first" ? "about" : "setup");

  function toggle(goal: JourneyGoal) {
    const on = goals.includes(goal);
    update({ goals: JOURNEY_GOAL_KEYS.filter((key) => (key === goal ? !on : goals.includes(key))) });
  }

  function onContinue(event: MouseEvent<HTMLAnchorElement>) {
    // A journey needs a goal; without one the screen stays (its hint is not drawn).
    if (goals.length) return;
    event.preventDefault();
    event.currentTarget.closest(".s30")?.querySelector<HTMLButtonElement>(".option")?.focus();
  }

  const options = (
    <div className="stack" style={{ "--gap": "10px" }} role="group" aria-label="Your goal">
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
      <AppBar><span className="label">Step 1 of 3</span></AppBar>
      <Rundown steps={SETUP_STEPS} current={0} label="Step 1 of 3" />

      <main className="screen" style={{ "--gap": "24px", paddingTop: "30px" }}>
        <div className="stack" style={{ "--gap": "10px" }}>
          <h1 className="display d-l">What do you want to be on camera for?</h1>
          <p className="hint">Pick one or more.</p>
        </div>
        {options}
      </main>

      <div className="dock">
        <Link className="btn btn-air btn-lg btn-block" href={next} onClick={onContinue}>Continue</Link>
      </div>
    </div>
  );

  // The large screen: the question on the left; the answers and the action after them on the right.
  const desk = (
    <div className="s30 only-desk">
      <div className="ob-page">
        <SetupTop current={0} label="Step 1 of 3" step="Step 1 of 3" />

        <main className="a-main ob-main">
          <div className="a-cols ob-cols">
            <div className="stack ob-head" style={{ "--gap": "10px" }}>
              <h1 className="display ob-title">What do you want to be on camera for?</h1>
              <p className="hint">Pick one or more.</p>
            </div>

            <div className="stack" style={{ "--gap": "24px" }}>
              {options}
              <Link className="btn btn-air btn-lg btn-block" href={next} onClick={onContinue}>Continue</Link>
            </div>
          </div>
        </main>
      </div>
    </div>
  );

  return byWidth(wide, phone, desk);
}
