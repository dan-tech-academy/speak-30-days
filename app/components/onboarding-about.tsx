"use client";

import Link from "next/link";
import { useRef, type ChangeEvent, type MouseEvent } from "react";
import {
  ABOUT_QUESTIONS, EMPTY_ANSWERS, composeProfileText, firstMissingAnswer, profileTextFits, stepPath,
  type AboutAnswers, type AboutKey,
} from "@/lib/onboarding-flow";
import { useJourneyDraft } from "./onboarding-draft";
import { AppBar } from "./ui/app-bar";
import { Fold } from "./ui/fold";
import { Rundown, SETUP_STEPS } from "./ui/rundown";
import { Seg } from "./ui/seg";

type Field = HTMLInputElement | HTMLTextAreaElement;

// Only quick answers are drawn; the paste mode waits for its board, so its button changes nothing yet.
const ANSWER_MODES = [
  { value: "quick", label: "Quick answers" },
  { value: "paste", label: "Paste from your AI" },
] as const;

function question(key: AboutKey): string {
  return ABOUT_QUESTIONS.find((item) => item.key === key)?.question ?? "";
}

/**
 * OnbAbout: three short answers and two optional ones, which the AI turns into the speaker profile
 * while the device check runs. A stored profile fills the answers in again.
 */
export function OnbAboutScreen({ stored }: { stored: { text: string; answers: AboutAnswers } | null }) {
  const { draft, update, latest } = useJourneyDraft();
  const fields = useRef<Partial<Record<AboutKey, Field | null>>>({});
  const answers = draft.about ?? stored?.answers ?? EMPTY_ANSWERS;

  function field(key: AboutKey) {
    return {
      id: `about-${key}`,
      name: key,
      value: answers[key],
      onChange: (event: ChangeEvent<Field>) => {
        const current = latest.current.about ?? stored?.answers ?? EMPTY_ANSWERS;
        update({ about: { ...current, [key]: event.target.value } });
      },
      ref: (element: Field | null) => {
        fields.current[key] = element;
      },
    };
  }

  function onContinue(event: MouseEvent<HTMLAnchorElement>) {
    // Missing or too short answers keep the screen, with the cursor in the field to complete; the
    // hint for it is not drawn yet.
    const missing = firstMissingAnswer(answers);
    const text = composeProfileText(latest.current.goals, answers);
    const blocked = missing ?? (text !== stored?.text && !profileTextFits(text) ? "work" : null);
    if (blocked) {
      event.preventDefault();
      fields.current[blocked]?.focus();
      return;
    }
    update({ about: answers });
  }

  return (
    <div className="s30 phone phone-column">
      <AppBar><span className="label">Step 2 of 3</span></AppBar>
      <Rundown steps={SETUP_STEPS} current={1} label="Step 2 of 3" />

      <main className="screen" style={{ "--gap": "24px", paddingTop: "30px" }}>
        <h1 className="display d-l">Tell the AI about you.</h1>

        <Seg options={ANSWER_MODES} value="quick" label="How to answer" />

        <div className="stack" style={{ "--gap": "18px" }}>
          <div className="field">
            <label className="field-label" htmlFor="about-name">{question("name")}</label>
            <input className="input" type="text" autoComplete="nickname" {...field("name")} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="about-work">{question("work")}</label>
            <textarea className="input" rows={3} {...field("work")}></textarea>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="about-audience">{question("audience")}</label>
            <textarea className="input" rows={2} {...field("audience")}></textarea>
          </div>
        </div>

        <Fold summary="Add more (optional)" open>
          <div className="fold-body stack" style={{ "--gap": "18px" }}>
            <div className="field">
              <label className="field-label" htmlFor="about-story">{question("story")}</label>
              <textarea className="input" rows={3} placeholder="A failure, a turning point, a lesson." {...field("story")}></textarea>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="about-opinion">{question("opinion")}</label>
              <textarea className="input" rows={2} placeholder="Something most people in your field get wrong." {...field("opinion")}></textarea>
            </div>
          </div>
        </Fold>
      </main>

      <div className="dock is-sticky">
        <Link className="btn btn-air btn-lg btn-block" href={stepPath("first", "setup")} onClick={onContinue}>Continue</Link>
      </div>
    </div>
  );
}
