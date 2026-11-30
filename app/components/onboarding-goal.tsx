"use client";

import Link from "next/link";
import { useRef, type MouseEvent } from "react";
import { JOURNEY_GOAL_KEYS, JOURNEY_GOALS, type JourneyGoal } from "@/lib/journey-rules";
import { stepPath, type JourneyFlow } from "@/lib/onboarding-flow";
import { useJourneyDraft } from "./onboarding-draft";
import { AppBar } from "./ui/app-bar";
import { CheckIcon } from "./ui/icons";
import { Rundown, SETUP_STEPS } from "./ui/rundown";

/** OnbGoal: what the person wants to be on camera for, one or more goals. */
export function OnbGoalScreen({ flow }: { flow: JourneyFlow }) {
  const { draft, update } = useJourneyDraft();
  const firstOption = useRef<HTMLButtonElement>(null);
  const goals = draft.goals;

  function toggle(goal: JourneyGoal) {
    const on = goals.includes(goal);
    update({ goals: JOURNEY_GOAL_KEYS.filter((key) => (key === goal ? !on : goals.includes(key))) });
  }

  function onContinue(event: MouseEvent<HTMLAnchorElement>) {
    // A journey needs a goal; without one the screen stays (its hint is not drawn yet).
    if (goals.length) return;
    event.preventDefault();
    firstOption.current?.focus();
  }

  return (
    <div className="s30 phone phone-column">
      <AppBar><span className="label">Step 1 of 3</span></AppBar>
      <Rundown steps={SETUP_STEPS} current={0} label="Step 1 of 3" />

      <main className="screen" style={{ "--gap": "24px", paddingTop: "30px" }}>
        <div className="stack" style={{ "--gap": "10px" }}>
          <h1 className="display d-l">What do you want to be on camera for?</h1>
          <p className="hint">Pick one or more.</p>
        </div>

        <div className="stack" style={{ "--gap": "10px" }} role="group" aria-label="Your goal">
          {JOURNEY_GOAL_KEYS.map((goal, index) => {
            const on = goals.includes(goal);
            return (
              <button
                key={goal}
                ref={index === 0 ? firstOption : undefined}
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
      </main>

      <div className="dock">
        <Link className="btn btn-air btn-lg btn-block" href={stepPath(flow, flow === "first" ? "about" : "setup")} onClick={onContinue}>Continue</Link>
      </div>
    </div>
  );
}
