"use client";

import type { KeyboardEvent, MouseEventHandler } from "react";
import { formatDuration } from "@/lib/format";
import { MAX_SCRIPT_REQUEST_LENGTH } from "@/lib/script-rules";
import Link from "./ui/link";
import { Dialog } from "./ui/dialog";
import { ErrorLine } from "./ui/error-line";
import { DismissIcon, SendIcon, SparkleIcon } from "./ui/icons";
import { Meter } from "./ui/meter";
import { ClockDigits, sessionErrorMessage } from "./session-parts";
import { PrepNotice, RequestQuote, type Layout } from "./session-prep-script";
import { coachParts, coachPercent, type PrepState } from "./session-prep-state";

/** The coach's quick requests, sent as written. */
export const QUICK_REQUESTS = ["Shorter", "Simpler words", "Stronger opening", "Sound more like me"] as const;

const NOTICES = {
  unavailable: { lead: "The AI coach is unavailable right now.", rest: "Your script is unchanged." },
  failed: { lead: "The coach couldn’t finish that.", rest: "Your script is unchanged. Send it again." },
  limit: { lead: "You’ve used today’s AI allowance.", rest: "Come back tomorrow." },
} as const;

export type CoachActions = {
  /** "Review my script". */
  onReview: () => void;
  /** A suggestion's "Try it", a quick request or the request box's text. */
  onRequest: (request: string) => void;
  onAsk: (text: string) => void;
  /** The coach waits while the script is rewritten. */
  waiting: boolean;
};

/** The clock and the bar while the coach reads or changes the script: an estimate, since an answer comes whole. */
function CoachProgress({ layout, title, label, seconds, task }: {
  layout: Layout;
  title: string;
  label: string;
  seconds: number;
  task: "review" | "edit";
}) {
  const percent = coachPercent(seconds, task);
  const ms = seconds * 1000;
  return (
    <>
      <div className="row between is-top" style={{ "--gap": "16px" }}>
        <p className={layout === "phone" ? "title" : "strong"}>{title}</p>
        <span className="timecode digits" role="timer" aria-label={formatDuration(ms)} style={{ paddingTop: "3px" }}>
          <ClockDigits ms={ms} />
        </span>
      </div>
      <Meter
        className="m-shimmer"
        value={percent}
        label={label}
        progress={{ now: percent, max: 100 }}
        fillStyle={{ background: "var(--accent-text)" }}
      />
    </>
  );
}

/**
 * What the coach shows on Pro, the same in the phone's sheet and the large screen's card: its notice, "Review my
 * script", the clock while it reads or works, the review with "Try it" on each suggestion, the request box and
 * the quick requests, each in the status the boards draw it in.
 */
function CoachBody({ layout, state, seconds, actions }: {
  layout: Layout;
  state: PrepState;
  seconds: number;
  actions: CoachActions;
}) {
  const parts = coachParts(state.coach);
  const ask = state.ask.trim();
  const send = () => {
    if (ask) actions.onRequest(ask);
  };
  const sendOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends, as in a chat box; Shift+Enter starts a new line. An input method confirming a word keeps its
    // Enter: Safari ends the composition before that Enter's keydown, which it marks with keyCode 229.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    send();
  };
  return (
    <>
      {parts.notice && <PrepNotice {...NOTICES[parts.notice]} />}
      {state.coach.line && <ErrorLine>{sessionErrorMessage(state.coach.line)}</ErrorLine>}
      {parts.actions && (
        <button
          className={layout === "phone" ? "btn btn-line btn-lg btn-block" : "btn btn-line btn-block"}
          type="button"
          disabled={actions.waiting}
          onClick={actions.onReview}
        >
          <SparkleIcon className="is-s" />Review my script
        </button>
      )}
      {parts.reading && (
        <div className="stack" style={{ "--gap": "14px" }} role="status">
          <CoachProgress layout={layout} title="The coach is reading your script" label="Review progress" seconds={seconds} task="review" />
        </div>
      )}
      {parts.working && (
        <div className="stack" style={{ "--gap": "14px" }} role="status">
          <RequestQuote request={state.coach.request} />
          <CoachProgress layout={layout} title="The coach is changing your script" label="Change progress" seconds={seconds} task="edit" />
        </div>
      )}
      {parts.review && (
        <div className="stack" style={{ "--gap": "12px" }}>
          <p className={layout === "phone" ? "title" : "strong"}>{parts.review.summary}</p>
          {parts.review.suggestions.length > 0 && (
            <ol className="ps-tips" aria-label="Suggestions">
              {parts.review.suggestions.map((suggestion, index) => (
                <li key={index} className="ps-tip">
                  <p>{suggestion}</p>
                  <button className="btn btn-quiet btn-sm" type="button" disabled={actions.waiting} onClick={() => actions.onRequest(suggestion)}>Try it</button>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      {parts.ask && (
        <div className="ps-ask">
          <textarea
            className="input"
            rows={1}
            aria-label="Ask for a change"
            placeholder="Ask for a change"
            maxLength={MAX_SCRIPT_REQUEST_LENGTH}
            value={state.ask}
            onChange={(event) => actions.onAsk(event.target.value)}
            onKeyDown={sendOnEnter}
          ></textarea>
          <button className="btn btn-air btn-icon ps-send" type="button" aria-label="Send" disabled={!ask || actions.waiting} onClick={send}>
            <SendIcon />
          </button>
        </div>
      )}
      {parts.actions && (
        <div className="ps-quick" role="group" aria-label="Quick requests">
          {QUICK_REQUESTS.map((request) => (
            <button key={request} type="button" disabled={actions.waiting} onClick={() => actions.onRequest(request)}>{request}</button>
          ))}
        </div>
      )}
    </>
  );
}

/** The coach on the phone (PrepScriptCoach): a sheet over Prep, opened by Coach, closed by its cross. */
export function CoachSheet({ state, seconds, actions, onClose }: {
  state: PrepState;
  seconds: number;
  actions: CoachActions;
  onClose: () => void;
}) {
  return (
    <Dialog onClose={onClose} labelledBy="ps-coach-title" tileClassName="ps-sheet">
      <div className="row between ps-sheet-head">
        <h2 id="ps-coach-title" className="display" style={{ fontSize: "19px", lineHeight: "1.3" }} tabIndex={-1} data-focus-home="coach">Ask the coach</h2>
        <button className="btn btn-quiet btn-icon" type="button" aria-label="Close" style={{ color: "var(--ink-2)" }} onClick={onClose}>
          <DismissIcon />
        </button>
      </div>
      <CoachBody layout="phone" state={state} seconds={seconds} actions={actions} />
    </Dialog>
  );
}

/**
 * The coach on a large screen (DeskPrepScript): a card beside the script. On Free (DeskPrepScriptFree) it carries
 * the Pro chip, and "Review my script" and the quick requests lead to Pro.
 */
export function CoachCard({ state, seconds, actions, onProLink }: {
  state: PrepState;
  seconds: number;
  actions: CoachActions;
  onProLink: MouseEventHandler<HTMLAnchorElement>;
}) {
  return (
    <section className="card stack" style={{ "--gap": "16px", padding: "20px 22px 22px" }} aria-labelledby="dp-coach-title">
      <div className="row between" style={{ minHeight: "26px" }}>
        <h2 id="dp-coach-title" className="title" tabIndex={-1} data-focus-home="coach">Ask the coach</h2>
        {!state.pro && <span className="chip chip-accent">Pro</span>}
      </div>
      {state.pro ? (
        <CoachBody layout="desk" state={state} seconds={seconds} actions={actions} />
      ) : (
        <>
          <Link className="btn btn-line btn-block" href="/pro" onClick={onProLink}><SparkleIcon className="is-s" />Review my script</Link>
          <div className="ps-quick" role="group" aria-label="Quick requests">
            {QUICK_REQUESTS.map((request) => <Link key={request} href="/pro" onClick={onProLink}>{request}</Link>)}
          </div>
        </>
      )}
    </section>
  );
}
