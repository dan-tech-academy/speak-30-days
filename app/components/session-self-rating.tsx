"use client";

import { useRef, useState, type ReactNode } from "react";
import type { SelfRating, TakeView } from "@/lib/journeys";
import { ErrorLine } from "./ui/error-line";
import { sessionErrorMessage } from "./session-parts";

/** The answers given so far; a rating is saved once all three are in. */
export type Answers = Partial<SelfRating>;

const CONFIDENCE = [1, 2, 3, 4, 5] as const;
const FLUENCY = ["Stumbled a lot", "A few slips", "Fluent"] as const;
const EYES = ["Rarely", "Sometimes", "Mostly"] as const;

function complete(answers: Answers): answers is SelfRating {
  return answers.confidence !== undefined && answers.fluency !== undefined && answers.eye_contact !== undefined;
}

/**
 * The self-rating of one take, shared by FreeResult and Feedback: the answers start from the stored
 * rating, are saved as soon as all three are given, and again on every change. Saves run one after
 * another, so the last answer given is the one stored. `error` names a failed save for the
 * screen-reader alert, as no board draws one.
 */
export function useSelfRating(view: TakeView) {
  const [answers, setAnswers] = useState<Answers>(view.self_rating ?? {});
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef<Promise<void>>(Promise.resolve());

  const save = (rating: SelfRating) => {
    savingRef.current = savingRef.current.then(async () => {
      try {
        const response = await fetch(`/api/recordings/${view.take.id}/self-rating`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(rating),
        });
        await response.body?.cancel();
        setError(response.ok ? null : "self_rating_failed");
      } catch {
        setError("self_rating_failed");
      }
    });
  };

  const answer = (field: keyof SelfRating, value: number) => {
    const next = { ...answers, [field]: value };
    setAnswers(next);
    if (complete(next)) save(next);
  };

  return { answers, answer, error };
}

/**
 * The three questions of "Rate it in 20 seconds", without their wrapper, which each board draws its
 * own way. `ids` prefixes the label ids, so a page holding both markups keeps them apart. A failed save
 * shows the app's error line under the questions, whose next answer saves again.
 */
export function SelfRatingQuestions({ answers, answer, ids, error = null }: {
  answers: Answers;
  answer: (field: keyof SelfRating, value: number) => void;
  ids: string;
  /** The code of a failed save, if the last one failed. */
  error?: string | null;
}) {
  return (
    <>
      <div className="stack" style={{ "--gap": "10px" }} role="group" aria-labelledby={`${ids}-confidence`}>
        <p id={`${ids}-confidence`} className="field-label">How confident were you?</p>
        <div className="scale">
          {CONFIDENCE.map((value) => (
            <Choice key={value} on={answers.confidence === value} onClick={() => answer("confidence", value)}>{value}</Choice>
          ))}
        </div>
        <div className="row between">
          <span className="caption">Very nervous</span>
          <span className="caption">Very confident</span>
        </div>
      </div>

      <div className="stack" style={{ "--gap": "10px" }} role="group" aria-labelledby={`${ids}-fluency`}>
        <p id={`${ids}-fluency`} className="field-label">How fluent was it?</p>
        <div className="scale fr-choice" style={{ gridTemplateColumns: "5fr 4fr 3fr" }}>
          {FLUENCY.map((text, index) => (
            <Choice key={text} on={answers.fluency === index + 1} onClick={() => answer("fluency", index + 1)}>{text}</Choice>
          ))}
        </div>
      </div>

      <div className="stack" style={{ "--gap": "10px" }} role="group" aria-labelledby={`${ids}-eyes`}>
        <p id={`${ids}-eyes`} className="field-label">Eyes on the lens?</p>
        <div className="scale fr-choice">
          {EYES.map((text, index) => (
            <Choice key={text} on={answers.eye_contact === index + 1} onClick={() => answer("eye_contact", index + 1)}>{text}</Choice>
          ))}
        </div>
      </div>
      {error && <ErrorLine>{sessionErrorMessage(error)}</ErrorLine>}
    </>
  );
}

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={on ? "is-on" : undefined} aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  );
}
