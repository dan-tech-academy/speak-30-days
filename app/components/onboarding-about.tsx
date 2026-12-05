"use client";

import Link from "./ui/link";
import { useRef, useState, type ChangeEvent, type MouseEvent } from "react";
import {
  ABOUT_QUESTIONS, EMPTY_ANSWERS, aboutProblem, composeProfileText, firstMissingAnswer, profileTextFits, setupBar, stepPath,
  type AboutAnswers, type AboutQuestion,
} from "@/lib/onboarding-flow";
import { MAX_PROFILE_NAME_LENGTH, MAX_PROFILE_TEXT_LENGTH } from "@/lib/profile-rules";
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

function question(key: AboutQuestion): string {
  return ABOUT_QUESTIONS.find((item) => item.key === key)?.question ?? "";
}

/** The text a field edits within About's answers. Until the picks are drawn, the audience is typed as its Other. */
function textOf(answers: AboutAnswers, key: AboutQuestion): string {
  if (key === "audience") return answers.audience.other;
  if (key === "needs") return answers.audience.needs;
  return answers[key];
}

function withText(answers: AboutAnswers, key: AboutQuestion, value: string): AboutAnswers {
  if (key === "audience") return { ...answers, audience: { ...answers.audience, other: value } };
  if (key === "needs") return { ...answers, audience: { ...answers.audience, needs: value } };
  return { ...answers, [key]: value };
}

/**
 * OnbAbout and DeskOnbAbout: three short answers and three optional ones. For a first profile the AI turns
 * them into the speaker profile while the device check runs; once a profile is stored, they are its own
 * answers, filled in again, and the device check saves only what changed.
 */
export function OnbAboutScreen({ stored }: { stored: AboutAnswers | null }) {
  const wide = useWideLayout();
  const { draft, update, latest } = useJourneyDraft();
  const fields = useRef<Partial<Record<AboutQuestion, Field | null>>>({});
  const answers = draft.about ?? stored ?? EMPTY_ANSWERS;
  // The answer a Continue was held back for, shaken once more on each refusal.
  const [refused, setRefused] = useState<{ key: AboutQuestion; count: number }>({ key: "name", count: 0 });
  const shake = (key: AboutQuestion) => (refused.key === key ? shakeStyle(refused.count) : undefined);

  function field(key: AboutQuestion) {
    return {
      id: `about-${key}`,
      name: key,
      value: textOf(answers, key),
      maxLength: key === "name" ? MAX_PROFILE_NAME_LENGTH : MAX_PROFILE_TEXT_LENGTH,
      onChange: (event: ChangeEvent<Field>) => {
        const current = latest.current.about ?? stored ?? EMPTY_ANSWERS;
        update({ about: withText(current, key, event.target.value) });
      },
      ref: (element: Field | null) => {
        fields.current[key] = element;
      },
    };
  }

  function onContinue(event: MouseEvent<HTMLAnchorElement>) {
    // Missing answers, answers the profile API would refuse, and a first profile's text too short for the
    // AI keep the screen, with the cursor in the field to complete; the hint for it is not drawn.
    const missing = firstMissingAnswer(answers);
    const refusal = aboutProblem(stored, answers)?.key ?? null;
    const short = !stored && !profileTextFits(composeProfileText(latest.current.goals, answers)) ? "work" : null;
    const blocked = missing ?? refusal ?? short;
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
          <input className="input" type="text" {...field("audience")} />
        </div>
        <div className="field" style={shake("needs")}>
          <label className="field-label" htmlFor="about-needs">{question("needs")}</label>
          <textarea className="input" rows={2} {...field("needs")}></textarea>
        </div>
      </div>

      <Fold summary="Add more (optional)" open>
        <div className="fold-body stack" style={{ "--gap": "18px" }}>
          <div className="field" style={shake("story")}>
            <label className="field-label" htmlFor="about-story">{question("story")}</label>
            <textarea className="input" rows={3} placeholder="A failure, a turning point, a lesson." {...field("story")}></textarea>
          </div>
          <div className="field" style={shake("belief")}>
            <label className="field-label" htmlFor="about-belief">{question("belief")}</label>
            <textarea className="input" rows={2} placeholder="Something most people in your field get wrong." {...field("belief")}></textarea>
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
