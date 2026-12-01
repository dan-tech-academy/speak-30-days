"use client";

import Link from "./ui/link";
import type { SelfRating, TakeView } from "@/lib/journeys";
import { PLANS, formatUsd } from "@/lib/billing/plans";
import { formatDuration } from "@/lib/format";
import { lengthNote, lengthScaleSeconds, percentOf } from "@/lib/session-format";
import { ChevronLeftIcon } from "./ui/icons";
import { RevealText } from "./reveal-text";
import { Rundown, SESSION_STEPS } from "./ui/rundown";
import { SessionBar } from "./ui/session-bar";
import { usePrefetchNextScript } from "./session-prefetch";
import { SelfRatingQuestions, useSelfRating, type Answers, type RatingError } from "./session-self-rating";

/** The fluency answer the upgrade tile's title speaks to ("You felt a few slips."). */
const A_FEW_SLIPS = 2;

/** What both markups show: the answers given so far, and where the actions lead. */
type ResultProps = {
  view: TakeView;
  answers: Answers;
  answer: (field: keyof SelfRating, value: number) => void;
  /** A failed save of the answers, shown under the questions. */
  ratingError: RatingError;
  /** "Day 2, take 1". */
  label: string;
  links: {
    done: string;
    /** The take holding the free analysis, while it exists: "See the AI feedback from Day 1". */
    freeFeedback: { href: string; dayNumber: number } | null;
  };
};

/**
 * The Free result: the take is saved and rated in three questions, since the free AI analysis went to
 * another take. FreeResult below 900px and DeskFreeResult from 900px, both rendered, with one set of
 * answers. The answers are saved as soon as all three are given, and again on every change.
 */
export function SessionFreeResult({ view }: { view: TakeView }) {
  const { answers, answer, error } = useSelfRating(view);

  usePrefetchNextScript(view.journey.id, view.day.day_number < view.journey.days ? view.day.day_number + 1 : null);

  const freeTake = view.free_feedback_take;
  const props: ResultProps = {
    view,
    answers,
    answer,
    ratingError: error,
    label: `Day ${view.day.day_number}, take ${view.take.take_number}`,
    links: {
      done: `/today?done=${view.journey.id}`,
      freeFeedback: freeTake
        ? { href: `/journeys/${freeTake.plan_id}/day/${freeTake.day_number}/take/${freeTake.id}`, dayNumber: freeTake.day_number }
        : null,
    },
  };
  return (
    <>
      <PhoneFreeResult {...props} />
      <DeskFreeResult {...props} />
    </>
  );
}

function PhoneFreeResult({ view, answers, answer, ratingError, label, links }: ResultProps) {
  return (
    <div className="s30 phone only-phone">
      <SessionBar backHref="/today" backLabel="Today" label={label} />
      <Rundown steps={SESSION_STEPS} current={3} label="Session steps" />

      <main className="screen" style={{ "--gap": "26px", paddingTop: "26px" }}>
        <h1 className="display d-m"><RevealText text="Saved. Rate it in 20 seconds." /></h1>

        <Questions answers={answers} answer={answer} error={ratingError} ids="q" />

        <TakeLength view={view} />

        <section className="slate is-studio stack m-lit" style={{ "--gap": "18px" }} aria-labelledby="up-title">
          <h2 id="up-title" className="display d-s">{upgradeTitle(answers)}</h2>
          <UpgradeActions freeFeedback={links.freeFeedback} />
        </section>
      </main>

      <div className="dock is-sticky">
        <Link className="btn btn-air btn-lg btn-block" href={links.done}>Done for today</Link>
      </div>
    </div>
  );
}

/** DeskFreeResult: the questions and the take's length beside the upgrade tile. */
function DeskFreeResult({ view, answers, answer, ratingError, label, links }: ResultProps) {
  return (
    <div className="s30 only-desk">
      <div className="dfr-page">
        <header className="df-top">
          <Link className="btn btn-quiet btn-sm" href="/today"><ChevronLeftIcon className="is-s" />Today</Link>
          <Rundown steps={SESSION_STEPS} current={3} label="Session steps" />
          <span className="label">{label}</span>
        </header>

        <main className="a-main stack" style={{ "--gap": "28px" }}>
          <h1 className="display dfr-title"><RevealText text="Saved. Rate it in 20 seconds." /></h1>

          <div className="a-cols dfr-cols">
            <div className="stack" style={{ "--gap": "26px" }}>
              <Questions answers={answers} answer={answer} error={ratingError} ids="dfr-q" />
              <TakeLength view={view} />
              <Link className="btn btn-air btn-lg" href={links.done} style={{ alignSelf: "flex-start", minWidth: "280px" }}>Done for today</Link>
            </div>

            <section className="slate is-studio dfr-up m-lit" aria-labelledby="dfr-up-title">
              <h2 id="dfr-up-title" className="display dfr-up-title">{upgradeTitle(answers)}</h2>
              <UpgradeActions freeFeedback={links.freeFeedback} />
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

/** The artboards speak to the "A few slips" answer; other answers keep the line that holds for all. */
function upgradeTitle(answers: Answers): string {
  return answers.fluency === A_FEW_SLIPS
    ? "You felt a few slips. The AI coach shows the exact second."
    : "The AI coach shows the exact second.";
}

/** The three questions, in the section FreeResult draws around them. */
function Questions({ answers, answer, error, ids }: { answers: Answers; answer: ResultProps["answer"]; error: RatingError; ids: string }) {
  return (
    <section className="stack" style={{ "--gap": "22px" }} aria-label="Three self-rating questions">
      <SelfRatingQuestions answers={answers} answer={answer} error={error} ids={ids} />
    </section>
  );
}

/** The take's length against the journey's take length. */
function TakeLength({ view }: { view: TakeView }) {
  const target = view.journey.take_seconds;
  const scale = lengthScaleSeconds(target);
  const durationMs = view.take.duration_ms;
  return (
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
  );
}

/** The upgrade, its prices and, while that take exists, the way to the free analysis. */
function UpgradeActions({ freeFeedback }: { freeFeedback: ResultProps["links"]["freeFeedback"] }) {
  return (
    <>
      <div className="stack" style={{ "--gap": "10px" }}>
        <Link className="btn btn-ink btn-lg btn-block m-sheen" href="/pro" style={{ padding: "0 12px" }}>Unlock the AI coach with Pro</Link>
        <p className="caption center">{`${formatUsd(PLANS.monthly.usd)} a month or ${formatUsd(PLANS.yearly.usd)} a year.`}</p>
      </div>
      {freeFeedback && (
        <p className="small center" style={{ margin: "-12px 0 -12px" }}>
          <Link className="link" href={freeFeedback.href} style={{ display: "inline-block", padding: "12px 8px" }}>
            {`See the AI feedback from Day ${freeFeedback.dayNumber}`}
          </Link>
        </p>
      )}
    </>
  );
}
