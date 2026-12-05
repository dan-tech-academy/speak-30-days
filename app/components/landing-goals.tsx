"use client";

import { useState } from "react";
import { JOURNEY_GOALS, type JourneyGoal } from "@/lib/journey-rules";
import { ActivePill } from "./ui/active-pill";

/**
 * The goals the landing page has a sample day for, in the order of its tabs. Setup and Me offer more goals;
 * the landing page keeps these four (owner, 2026-12-05).
 */
const LANDING_GOALS = ["personal_brand", "create_content", "spoken_english", "speak_up_in_meetings"] as const satisfies readonly JourneyGoal[];
type LandingGoal = (typeof LANDING_GOALS)[number];

/** The sample day each goal shows on the landing page: its title and the start of its script. */
const SAMPLES: Record<LandingGoal, { title: string; script: string }> = {
  personal_brand: {
    title: "The tool I'm building, in 90 seconds",
    script: "I'm Dan, a software engineer. For eight months I have built one tool after work: it turns a messy pull request into a two-minute walkthrough. Not for my team. For anyone learning to read code…",
  },
  create_content: {
    title: "The hello I'll use in every video",
    script: "Hi, I'm Khoa. Every week I try one street food stall and tell you the truth about it, even when it's bad. If you have ever stood at a noodle cart with no idea what to order, this channel is for you…",
  },
  spoken_english: {
    title: "Why I left engineering for design",
    script: "Three years ago I was a civil engineer who drew bridges. Today I draw buttons, and I have never been happier. People ask me if I miss the big projects. I tell them a button is a bridge too…",
  },
  speak_up_in_meetings: {
    title: "My weekly update in 90 seconds",
    script: "This week my team finished two things and is late on one. I'll start with the late one, because that is where I need your decision. The payment design is three days behind, and here are two ways to catch up…",
  },
};

/** "Pick your goal.": one tab per goal and the sample script of the chosen one. */
export function LandingGoals() {
  const [goal, setGoal] = useState<LandingGoal>(LANDING_GOALS[0]);
  const sample = SAMPLES[goal];
  return (
    <>
      <div className="w-tabs" role="group" aria-label="Goal">
        {/* One ink pill slides to the goal chosen, as the large screen's journey pills do. */}
        <ActivePill name="landing-goals" activeSelector=":scope > .is-on" watch={goal} />
        {LANDING_GOALS.map((key) => (
          <button
            key={key}
            className={key === goal ? "w-tab is-on" : "w-tab"}
            type="button"
            aria-pressed={key === goal}
            onClick={() => setGoal(key)}
          >
            {JOURNEY_GOALS[key]}
          </button>
        ))}
      </div>
      {/* The sheet stays where it is; the chosen goal's title and script rise into it, keyed by the goal
          so that every choice replays their entrance. */}
      <article className="w-sheet">
        <h3 key={`title-${goal}`} className="display w-h3 m-in">{sample.title}</h3>
        <p key={`script-${goal}`} className="script m-in-2">{sample.script}</p>
      </article>
    </>
  );
}
