"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import type { SelfRating, TakeView } from "@/lib/journeys";
import { PLANS, formatUsd } from "@/lib/billing/plans";
import { formatDuration } from "@/lib/format";
import { lengthNote, lengthScaleSeconds, percentOf } from "@/lib/session-format";
import { Rundown, SESSION_STEPS } from "./ui/rundown";
import { SessionBar } from "./ui/session-bar";
import { SessionAlert } from "./session-parts";
import { usePrefetchNextScript } from "./session-prefetch";

type Answers = Partial<SelfRating>;

const CONFIDENCE = [1, 2, 3, 4, 5] as const;
const FLUENCY = ["Stumbled a lot", "A few slips", "Fluent"] as const;
const EYES = ["Rarely", "Sometimes", "Mostly"] as const;
/** The fluency answer the upgrade tile's title speaks to ("You felt a few slips."). */
const A_FEW_SLIPS = 2;

function complete(answers: Answers): answers is SelfRating {
  return answers.confidence !== undefined && answers.fluency !== undefined && answers.eye_contact !== undefined;
}

/**
 * The Free result (drawn for the phone only): the take is saved and rated in three questions, since
 * the free AI analysis went to another take. The answers are saved as soon as all three are given,
 * and again on every change. On a large screen it sits in the centred phone column.
 */
export function SessionFreeResult({ view }: { view: TakeView }) {
  const [answers, setAnswers] = useState<Answers>(view.self_rating ?? {});
  const [error, setError] = useState<string | null>(null);
  // Saves run one after another, so the last answer given is the one stored.
  const savingRef = useRef<Promise<void>>(Promise.resolve());

  usePrefetchNextScript(view.journey.id, view.day.day_number < view.journey.days ? view.day.day_number + 1 : null);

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

  const target = view.journey.take_seconds;
  const scale = lengthScaleSeconds(target);
  const durationMs = view.take.duration_ms;
  const freeTake = view.free_feedback_take;
  const label = `Day ${view.day.day_number}, take ${view.take.take_number}`;

  return (
    <div className="s30 phone phone-column">
      <SessionBar backHref="/today" backLabel="Today" label={label} />
      <Rundown steps={SESSION_STEPS} current={3} label="Session steps" />

      <main className="screen" style={{ "--gap": "26px", paddingTop: "26px" }}>
        <h1 className="display d-m">Saved. Rate it in 20 seconds.</h1>

        <section className="stack" style={{ "--gap": "22px" }} aria-label="Three self-rating questions">
          <div className="stack" style={{ "--gap": "10px" }} role="group" aria-labelledby="q-confidence">
            <p id="q-confidence" className="field-label">How confident were you?</p>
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

          <div className="stack" style={{ "--gap": "10px" }} role="group" aria-labelledby="q-fluency">
            <p id="q-fluency" className="field-label">How fluent was it?</p>
            <div className="scale fr-choice" style={{ gridTemplateColumns: "5fr 4fr 3fr" }}>
              {FLUENCY.map((text, index) => (
                <Choice key={text} on={answers.fluency === index + 1} onClick={() => answer("fluency", index + 1)}>{text}</Choice>
              ))}
            </div>
          </div>

          <div className="stack" style={{ "--gap": "10px" }} role="group" aria-labelledby="q-eyes">
            <p id="q-eyes" className="field-label">Eyes on the lens?</p>
            <div className="scale fr-choice">
              {EYES.map((text, index) => (
                <Choice key={text} on={answers.eye_contact === index + 1} onClick={() => answer("eye_contact", index + 1)}>{text}</Choice>
              ))}
            </div>
          </div>
        </section>

        <section className="card stack" style={{ "--gap": "12px" }} aria-label="Length of this take">
          <div className="row between" style={{ alignItems: "flex-end" }}>
            <p className="stat-value">{formatDuration(durationMs)}</p>
            {durationMs !== null && <p className="stat-note" style={{ paddingBottom: "2px", textAlign: "right" }}>{lengthNote(durationMs, target)}</p>}
          </div>
          <div className="stack" style={{ "--gap": "4px" }}>
            <div
              className="fr-bar"
              role="img"
              aria-label={`This take is ${formatDuration(durationMs)} on a scale that ends at ${formatDuration(scale * 1000)}. The ${target}-second mark sits at ${formatDuration(target * 1000)}.`}
            >
              <span className="fr-bar-track"></span>
              <span className="fr-bar-fill" style={{ width: percentOf((durationMs ?? 0) / 1000, scale) }}></span>
              <span className="fr-bar-target" style={{ left: percentOf(target, scale) }}></span>
            </div>
            <div className="fr-bar-scale" aria-hidden="true">
              <span className="caption" style={{ left: "0" }}>{formatDuration(0)}</span>
              <span className="caption" style={{ left: percentOf(target, scale), transform: "translateX(-50%)" }}>{formatDuration(target * 1000)}</span>
              <span className="caption" style={{ right: "0" }}>{formatDuration(scale * 1000)}</span>
            </div>
          </div>
        </section>

        <section className="slate is-studio stack" style={{ "--gap": "18px" }} aria-labelledby="up-title">
          {/* The artboard speaks to the "A few slips" answer; other answers keep the line that holds for all. */}
          <h2 id="up-title" className="display d-s">
            {answers.fluency === A_FEW_SLIPS ? "You felt a few slips. The AI coach shows the exact second." : "The AI coach shows the exact second."}
          </h2>
          <div className="stack" style={{ "--gap": "10px" }}>
            <Link className="btn btn-ink btn-lg btn-block" href="/pro" style={{ padding: "0 12px" }}>Unlock the AI coach with Pro</Link>
            <p className="caption center">{`${formatUsd(PLANS.monthly.usd)} a month or ${formatUsd(PLANS.yearly.usd)} a year.`}</p>
          </div>
          {freeTake && (
            <p className="small center" style={{ margin: "-12px 0 -12px" }}>
              <Link
                className="link"
                href={`/journeys/${freeTake.plan_id}/day/${freeTake.day_number}/take/${freeTake.id}`}
                style={{ display: "inline-block", padding: "12px 8px" }}
              >
                {`See the AI feedback from Day ${freeTake.day_number}`}
              </Link>
            </p>
          )}
        </section>
      </main>

      <div className="dock is-sticky">
        <Link className="btn btn-air btn-lg btn-block" href={`/today?done=${view.journey.id}`}>Done for today</Link>
      </div>
      <SessionAlert code={error} />
    </div>
  );
}

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={on ? "is-on" : undefined} aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  );
}
