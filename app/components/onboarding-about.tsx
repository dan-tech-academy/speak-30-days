"use client";

import Link from "./ui/link";
import { useRef, useState, type ChangeEvent, type MouseEvent } from "react";
import {
  ABOUT_QUESTIONS, EMPTY_ANSWERS, composeProfileText, firstMissingAnswer, profileTextFits, setupBar, stepPath,
  type AboutAnswers, type AboutKey,
} from "@/lib/onboarding-flow";
import { useJourneyDraft } from "./onboarding-draft";
import { byWidth, SetupPhoneTop, SetupTop, useWideLayout } from "./onboarding-layout";
import { shakeStyle } from "./motion";
import { RevealText } from "./reveal-text";
import { Fold } from "./ui/fold";
import { Seg } from "./ui/seg";

type Field = HTMLInputElement | HTMLTextAreaElement;

// Only quick answers are drawn; the paste mode has no board, so its button changes nothing.
const ANSWER_MODES = [
  { value: "quick", label: "Quick answers" },
  { value: "paste", label: "Paste from your AI" },
] as const;

function question(key: AboutKey): string {
  return ABOUT_QUESTIONS.find((item) => item.key === key)?.question ?? "";
}

/**
 * OnbAbout and DeskOnbAbout: three short answers and two optional ones, which the AI turns into the
 * speaker profile while the device check runs. A stored profile fills the answers in again.
 */
export function OnbAboutScreen({ stored }: { stored: { text: string; answers: AboutAnswers } | null }) {
  const wide = useWideLayout();
  const { draft, update, latest } = useJourneyDraft();
  const fields = useRef<Partial<Record<AboutKey, Field | null>>>({});
  const answers = draft.about ?? stored?.answers ?? EMPTY_ANSWERS;
  // The answer a Continue was held back for, shaken once more on each refusal.
  const [refused, setRefused] = useState<{ key: AboutKey; count: number }>({ key: "name", count: 0 });
  const shake = (key: AboutKey) => (refused.key === key ? shakeStyle(refused.count) : undefined);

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
    // hint for it is not drawn.
    const missing = firstMissingAnswer(answers);
    const text = composeProfileText(latest.current.goals, answers);
    const blocked = missing ?? (text !== stored?.text && !profileTextFits(text) ? "work" : null);
    if (blocked) {
      event.preventDefault();
      setRefused((last) => ({ key: blocked, count: last.count + 1 }));
      fields.current[blocked]?.focus();
      return;
    }
    update({ about: answers });
  }

  const modes = <Seg options={ANSWER_MODES} value="quick" label="How to answer" />;

  const questions = (
    <>
      <div className="stack" style={{ "--gap": "18px" }}>
        <div className="field" style={shake("name")}>
          <label className="field-label" htmlFor="about-name">{question("name")}</label>
          <input className="input" type="text" autoComplete="nickname" {...field("name")} />
        </div>
        <div className="field" style={shake("work")}>
          <label className="field-label" htmlFor="about-work">{question("work")}</label>
          <textarea className="input" rows={3} {...field("work")}></textarea>
        </div>
        <div className="field" style={shake("audience")}>
          <label className="field-label" htmlFor="about-audience">{question("audience")}</label>
          <textarea className="input" rows={2} {...field("audience")}></textarea>
        </div>
      </div>

      <Fold summary="Add more (optional)" open>
        <div className="fold-body stack" style={{ "--gap": "18px" }}>
          <div className="field" style={shake("story")}>
            <label className="field-label" htmlFor="about-story">{question("story")}</label>
            <textarea className="input" rows={3} placeholder="A failure, a turning point, a lesson." {...field("story")}></textarea>
          </div>
          <div className="field" style={shake("opinion")}>
            <label className="field-label" htmlFor="about-opinion">{question("opinion")}</label>
            <textarea className="input" rows={2} placeholder="Something most people in your field get wrong." {...field("opinion")}></textarea>
          </div>
        </div>
      </Fold>
    </>
  );

  const next = stepPath("first", "setup");
  // Continue catches the light once the answers it needs are in.
  const continueClass = firstMissingAnswer(answers) === null ? "btn btn-air btn-lg btn-block m-sheen" : "btn btn-air btn-lg btn-block";
  const bar = setupBar("first", "about");

  const phone = (
    <div className="s30 phone only-phone">
      <SetupPhoneTop bar={bar} />

      <main className="screen" style={{ "--gap": "24px", paddingTop: "30px" }}>
        <h1 className="display d-l"><RevealText text="Tell the AI about you." /></h1>
        {modes}
        {questions}
      </main>

      <div className="dock is-sticky m-dock">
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
            <div className="ob-head">
              <h1 className="display ob-title"><RevealText text="Tell the AI about you." /></h1>
            </div>

            <div className="stack" style={{ "--gap": "24px" }}>
              {modes}
              {questions}
              <Link className={continueClass} href={next} onClick={onContinue}>Continue</Link>
            </div>
          </div>
        </main>
      </div>
    </div>
  );

  return byWidth(wide, phone, desk);
}
