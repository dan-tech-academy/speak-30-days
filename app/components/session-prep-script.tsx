"use client";

import type { ChangeEvent, MouseEventHandler, ReactNode } from "react";
import { formatDuration } from "@/lib/format";
import type { MarkedParagraph } from "@/lib/script-diff";
import { MAX_SCRIPT_LENGTH, scriptParagraphs } from "@/lib/script-rules";
import { scriptUnitsLabel } from "@/lib/session-format";
import { countSpokenUnits, estimateSeconds } from "@/lib/speaking-rate";
import Link from "./ui/link";
import { CheckIcon, PencilIcon, RefreshIcon, SparkleIcon } from "./ui/icons";
import { Seg } from "./ui/seg";

export type Layout = "phone" | "desk";

/** The script card while the script is written: soft lines in the script's rhythm. */
const SCRIPT_PLACEHOLDER = ["100%", "94%", "98%", "90%", "96%", "58%"].map((width) => (
  <span key={width} className="m-skel" style={{ width }}></span>
));

const VERSIONS = [
  { value: "suggested" as const, label: "Suggested" },
  { value: "current" as const, label: "Current" },
];

/**
 * The notice of the boards: an alert circle, a bold first sentence and the rest in the notice's tone, as
 * "The script changed on another screen. Your draft is still here." and the coach's notices.
 */
export function PrepNotice({ lead, rest }: { lead: string; rest: string }) {
  return (
    <p className="notice ps-alert" role="alert">
      <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"></circle><path d="M12 7.5v5.5M12 16.5v.01"></path></svg>
      <span><span className="strong">{lead}</span>{` ${rest}`}</span>
    </p>
  );
}

/** A script's length against the take, as the dock's meter shows it while a draft or a proposal is open. */
export function scriptLength(text: string, language: string, unit: "word" | "syllable" | "char", takeSeconds: number) {
  const units = countSpokenUnits(text, language);
  const seconds = units > 0 ? estimateSeconds(units, language) : 0;
  const estimate = formatDuration(seconds * 1000);
  const take = formatDuration(takeSeconds * 1000);
  return {
    units: scriptUnitsLabel(units, unit),
    seconds,
    estimate,
    take,
    percent: takeSeconds > 0 ? Math.min(100, Math.round((seconds / takeSeconds) * 100)) : 0,
  };
}

/** "01:10 of 01:30", the unit count and the bar of the reading time against the take length. */
export function LengthMeter({ length, takeSeconds }: { length: ReturnType<typeof scriptLength>; takeSeconds: number }) {
  return (
    <div className="stack" style={{ "--gap": "8px" }}>
      <div className="row between">
        <p className="small"><span className="strong">{length.estimate}</span> <span className="faint">{`of ${length.take}`}</span></p>
        <p className="small faint">{length.units}</p>
      </div>
      <div
        className="meter"
        role="meter"
        aria-label="Reading time against the take length"
        aria-valuemin={0}
        aria-valuemax={takeSeconds}
        aria-valuenow={length.seconds}
        aria-valuetext={`${length.estimate} of ${length.take}`}
      >
        <i style={{ width: `${length.percent}%` }}></i>
      </div>
    </div>
  );
}

/** The unit count and the take length beside "Your script", popping in with each new script. */
export function ScriptChips({ units, takeSeconds }: { units: string; takeSeconds: number }) {
  return (
    <span className="row m-chips" style={{ "--gap": "6px" }}>
      <span className="chip"><span key={units} className="m-roll">{units}</span></span>
      <span className="chip">{formatDuration(takeSeconds * 1000)}</span>
    </span>
  );
}

/** The request a proposal answers, quoted above it with the coach's sparkle. */
export function RequestQuote({ request }: { request: string }) {
  return (
    <p className="ps-request"><SparkleIcon className="is-s" /><span>{request}</span></p>
  );
}

/** Suggested and Current: the proposal with what it adds marked, or the saved script with what it takes out. */
export function VersionSwitch({ compare, onCompare }: { compare: "suggested" | "current"; onCompare: (view: "suggested" | "current") => void }) {
  return <Seg options={VERSIONS} value={compare} onChange={onCompare} label="Version to read" />;
}

/** The saved script, one paragraph per line, rising in with each new script; a rewritten one steps back. */
export function ScriptText({ script, language, rewriting }: { script: string; language: string; rewriting: boolean }) {
  return (
    <div key={script} className={rewriting ? "script m-in is-rewriting" : "script m-in"} lang={language}>
      {scriptParagraphs(script).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
    </div>
  );
}

/**
 * A proposal's paragraphs with their marks: new text on the Suggested view, removed text on the Current view.
 * The marks are `ins` and `del`, so a screen reader can tell what changed, not only the tint.
 */
export function MarkedText({ paragraphs, compare, language }: { paragraphs: MarkedParagraph[]; compare: "suggested" | "current"; language: string }) {
  const Mark = compare === "suggested" ? "ins" : "del";
  const markClass = compare === "suggested" ? "ps-new" : "ps-gone";
  return (
    <div className="script" lang={language}>
      {paragraphs.map((runs, index) => (
        <p key={index}>{runs.map((run, at) => (run.mark ? <Mark key={at} className={markClass}>{run.text}</Mark> : <span key={at}>{run.text}</span>))}</p>
      ))}
    </div>
  );
}

/** The card while the script is on its way: soft lines breathing in its place. */
export function ScriptPlaceholder() {
  return <div className="script" aria-hidden="true">{SCRIPT_PLACEHOLDER}</div>;
}

/**
 * The card when the day's script could not be written: the error line, then "Try again", and "Write my own"
 * to write it by hand.
 */
export function ScriptFailed({ line, onRetry, onWriteOwn }: { line: ReactNode; onRetry: () => void; onWriteOwn: () => void }) {
  return (
    <div className="stack" style={{ "--gap": "14px" }}>
      {line}
      <div className="row wrap" style={{ "--gap": "8px" }}>
        <button className="btn btn-line btn-sm" type="button" onClick={onRetry}>
          <RefreshIcon className="is-s" />Try again
        </button>
        <button className="btn btn-quiet btn-sm" type="button" onClick={onWriteOwn}>
          <PencilIcon className="is-s" />Write my own
        </button>
      </div>
    </div>
  );
}

/**
 * The editor: the board's card-like text area, named by "Your script", up to the longest script a person can
 * save. It takes focus when Edit or "Write my own" opens it, since the button pressed is gone; a draft kept on
 * the device opens it without focus. It holds still while the draft is saved.
 */
export function ScriptEditor({ layout, draft, language, labelledBy, focus, saving, onType }: {
  layout: Layout;
  draft: string;
  language: string;
  labelledBy: string;
  focus: boolean;
  saving: boolean;
  onType: (draft: string) => void;
}) {
  return (
    <textarea
      className="ps-edit"
      lang={language}
      rows={layout === "phone" ? 46 : 32}
      aria-labelledby={labelledBy}
      value={draft}
      maxLength={MAX_SCRIPT_LENGTH}
      autoFocus={focus}
      readOnly={saving}
      onChange={(event: ChangeEvent<HTMLTextAreaElement>) => onType(event.target.value)}
    ></textarea>
  );
}

/**
 * The script's tools under the card: Edit and Rewrite, and on the phone the coach (a button that opens its
 * sheet on Pro, a link to Pro with its chip on Free); on a large screen "Script saved" ends the row.
 */
export function ScriptTools({ layout, pro, waiting, rewriting, saved, onEdit, onRewrite, onCoach, onProLink }: {
  layout: Layout;
  pro: boolean;
  /** Edit and Rewrite wait while the script is rewritten or the coach is working on it. */
  waiting: boolean;
  rewriting: boolean;
  saved: boolean;
  onEdit: () => void;
  onRewrite: () => void;
  onCoach: () => void;
  onProLink: MouseEventHandler<HTMLAnchorElement>;
}) {
  return (
    <div className={layout === "phone" ? "row wrap ps-tools" : "row ps-tools"} style={{ "--gap": "2px" }}>
      <button className="btn btn-quiet btn-sm" type="button" disabled={waiting} onClick={onEdit}>
        <PencilIcon className="is-s" />Edit
      </button>
      <button
        className="btn btn-quiet btn-sm"
        type="button"
        aria-haspopup="dialog"
        disabled={waiting}
        aria-busy={rewriting || undefined}
        onClick={onRewrite}
      >
        <RefreshIcon className="is-s" />Rewrite
      </button>
      {layout === "phone" && (pro ? (
        <button className="btn btn-quiet btn-sm" type="button" aria-haspopup="dialog" disabled={rewriting} onClick={onCoach}>
          <SparkleIcon className="is-s" />Coach
        </button>
      ) : (
        <Link className="btn btn-quiet btn-sm" href="/pro" onClick={onProLink}>
          <SparkleIcon className="is-s" />Coach<span className="chip chip-accent">Pro</span>
        </Link>
      ))}
      {layout === "desk" && saved && (
        <span className="chip chip-accent ps-saved m-in" role="status"><CheckIcon className="is-s" />Script saved</span>
      )}
    </div>
  );
}

/** "Script saved" on the phone: a dark chip above the dock for a moment after a save. */
export function SavedToast() {
  return <p className="chip chip-ink ps-toast m-in" role="status"><CheckIcon className="is-s" />Script saved</p>;
}
