"use client";

import Link from "./ui/link";
import { useRef, useState, type ChangeEvent, type MouseEvent } from "react";
import {
  ABOUT_QUESTIONS, EMPTY_ANSWERS, aboutProblem, composeProfileText, firstMissingAnswer, profileTextFits, setupBar, stepPath,
  type AboutAnswers, type AboutQuestion,
} from "@/lib/onboarding-flow";
import { AUDIENCE_KEYS, AUDIENCES, MAX_PROFILE_NAME_LENGTH, MAX_PROFILE_TEXT_LENGTH } from "@/lib/profile-rules";
import { PROFILE_FIELDS } from "./me-view";
import { useJourneyDraft } from "./onboarding-draft";
import { byWidth, SetupPhoneTop, SetupTop, useWideLayout } from "./onboarding-layout";
import { shakeStyle } from "./motion";
import { RevealText } from "./reveal-text";
import { Fold } from "./ui/fold";
import { GrowText } from "./ui/grow-text";
import { Picks } from "./ui/picks";
import { Seg } from "./ui/seg";

type Field = HTMLInputElement | HTMLTextAreaElement;

/** The questions answered in a text field; the audience's is answered by its picks and Other. */
type TextQuestion = Exclude<AboutQuestion, "audience">;

/** The boards' name of each text field, which its id follows: the belief's keeps setup's earlier name. */
const FIELD_NAMES: Record<TextQuestion, string> = { name: "name", work: "work", needs: "needs", story: "story", belief: "opinion" };

// Only quick answers are drawn; the paste mode has no board, so its button changes nothing.
const ANSWER_MODES = [
  { value: "quick", label: "Quick answers" },
  { value: "paste", label: "Paste from your AI" },
] as const;

function question(key: AboutQuestion): string {
  return ABOUT_QUESTIONS.find((item) => item.key === key)?.question ?? "";
}

function textOf(answers: AboutAnswers, key: TextQuestion): string {
  return key === "needs" ? answers.audience.needs : answers[key];
}

function withText(answers: AboutAnswers, key: TextQuestion, value: string): AboutAnswers {
  return key === "needs" ? { ...answers, audience: { ...answers.audience, needs: value } } : { ...answers, [key]: value };
}

/**
 * OnbAboutPicks and DeskOnbAboutPicks: the name, the work, who the person talks to (the audience picks and Other)
 * and what those people need, then the optional fold with a moment and a belief. Each text takes 500 characters
 * and the name 80; the text boxes grow with their text and show their count near the limit. For a first profile
 * the AI turns the answers into the speaker profile while the device check runs; once a profile is stored, they
 * are its own answers, filled in again, and the device check saves only what changed.
 */
export function OnbAboutScreen({ stored }: { stored: AboutAnswers | null }) {
  const wide = useWideLayout();
  const { draft, update, latest } = useJourneyDraft();
  const fields = useRef<Partial<Record<TextQuestion, Field | null>>>({});
  const answers = draft.about ?? stored ?? EMPTY_ANSWERS;
  // The answer a Continue was held back for, shaken once more on each refusal.
  const [refused, setRefused] = useState<{ key: AboutQuestion; count: number }>({ key: "name", count: 0 });
  const shake = (key: AboutQuestion) => (refused.key === key ? shakeStyle(refused.count) : undefined);

  /** Keeps a change of the answers for setup, made to the latest ones so that quick edits build on each other. */
  function edit(change: (current: AboutAnswers) => AboutAnswers) {
    update({ about: change(latest.current.about ?? stored ?? EMPTY_ANSWERS) });
  }

  function field(key: TextQuestion) {
    return {
      id: `about-${FIELD_NAMES[key]}`,
      name: FIELD_NAMES[key],
      value: textOf(answers, key),
      maxLength: key === "name" ? MAX_PROFILE_NAME_LENGTH : MAX_PROFILE_TEXT_LENGTH,
      onChange: (event: ChangeEvent<Field>) => {
        const value = event.target.value;
        edit((current) => withText(current, key, value));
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
      // The audience is completed in Other's field once it is on (its words may also be too long), else by a pick.
      const root = event.currentTarget.closest(".s30");
      const target = blocked === "audience"
        ? root?.querySelector<HTMLElement>("#about-audience-other") ?? root?.querySelector<HTMLElement>(".pick")
        : fields.current[blocked];
      target?.focus();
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
          <GrowText rows={3} {...field("work")} />
        </div>
        <div className="field" style={shake("audience")}>
          <Picks
            id="about-audience"
            name="audience"
            label={question("audience")}
            keys={AUDIENCE_KEYS}
            labels={AUDIENCES}
            picks={answers.audience.picks}
            onPicks={(picks) => edit((current) => ({ ...current, audience: { ...current.audience, picks } }))}
            other={answers.audience.other}
            onOther={(other) => edit((current) => ({ ...current, audience: { ...current.audience, other } }))}
            otherLabel={PROFILE_FIELDS["audience.other"].label}
            otherMax={MAX_PROFILE_TEXT_LENGTH}
          />
        </div>
        <div className="field" style={shake("needs")}>
          <label className="field-label" htmlFor="about-needs">{question("needs")}</label>
          <GrowText rows={2} {...field("needs")} />
        </div>
      </div>

      <Fold summary="Add more (optional)" open>
        <div className="fold-body stack" style={{ "--gap": "18px" }}>
          <div className="field" style={shake("story")}>
            <label className="field-label" htmlFor="about-story">{question("story")}</label>
            <GrowText rows={3} placeholder="A failure, a turning point, a lesson." {...field("story")} />
          </div>
          <div className="field" style={shake("belief")}>
            <label className="field-label" htmlFor="about-opinion">{question("belief")}</label>
            <GrowText rows={2} placeholder="Something most people in your field get wrong." {...field("belief")} />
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
