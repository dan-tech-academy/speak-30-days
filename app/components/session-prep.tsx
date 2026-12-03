"use client";

import Link from "./ui/link";
import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { formatDuration, withLabel } from "@/lib/format";
import { scriptUnitsLabel } from "@/lib/session-format";
import { countSpokenUnits } from "@/lib/speaking-rate";
import { useConfirm } from "./confirm-dialog";
import { ChevronLeftIcon, MicIcon, RefreshIcon, VideoIcon } from "./ui/icons";
import { Rundown, SESSION_STEPS } from "./ui/rundown";
import { Seg } from "./ui/seg";
import { SessionBar } from "./ui/session-bar";
import { ErrorLine } from "./ui/error-line";
import { RevealText } from "./reveal-text";
import { sessionErrorMessage } from "./session-parts";
import { useHeightGlide } from "./use-height-glide";

type Mode = "video" | "audio";
/** The recording mode last chosen in this browser. */
const MODE_KEY = "s30_mode";
const SCRIPT_ERRORS = new Set(["ai_unavailable", "ai_rate_limited", "script_changed", "day_not_found"]);

/** The script card while the script is written: soft lines in the script's rhythm. */
const SCRIPT_PLACEHOLDER = ["100%", "94%", "98%", "90%", "96%", "58%"].map((width) => (
  <span key={width} className="m-skel" style={{ width }}></span>
));

const MODES = [
  { value: "video" as const, label: <><VideoIcon className="is-s" />Video</> },
  { value: "audio" as const, label: <><MicIcon className="is-s" />Audio only</> },
];

/**
 * Prep: today's skill, the coach's note from the day before, the script, and the choice of video or
 * audio before "Record". The phone markup (Prep) shows below 900px and the large-screen one (DeskPrep)
 * from 900px; both read the same state, so the script is asked for once.
 */
export function SessionPrep({
  journeyId,
  dayNumber,
  days,
  takeSeconds,
  language,
  title,
  skill,
  coachNote,
  initialScript,
  unit,
  hasTakes,
}: {
  journeyId: string;
  dayNumber: number;
  /** The journey's length ("Day 9 of 30"). */
  days: number;
  /** The journey's take length, the length the script is written for ("01:30"). */
  takeSeconds: number;
  /** The script's language. */
  language: string;
  title: string;
  /** Today's skill, a sentence. */
  skill: string;
  /** The coach's note on the day before, when that day has one. */
  coachNote: string | null;
  initialScript: string | null;
  unit: "word" | "syllable" | "char";
  /** Rewrite stays hidden on a day with takes until Prep can say that its takes keep their script. */
  hasTakes: boolean;
}) {
  const confirm = useConfirm();
  const [script, setScript] = useState(initialScript ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("video");
  const requestedRef = useRef(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(MODE_KEY);
      if (saved === "audio" || saved === "video") setMode(saved);
    } catch { /* storage may be unavailable */ }
  }, []);

  // The server claims the day while it writes, so a second request waits for the same script.
  // A rewrite names the script it replaces: one changed on another device is shown instead of rewritten.
  const requestScript = useCallback(async (rewriteOf: string | null) => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/journeys/${journeyId}/days/${dayNumber}/script${rewriteOf !== null ? "?regenerate=1" : ""}`, {
        method: "POST",
        ...(rewriteOf !== null ? { headers: { "content-type": "application/json" }, body: JSON.stringify({ base: rewriteOf }) } : {}),
      });
      const result = await response.json().catch(() => ({})) as { error?: string; script?: string | null };
      if (result.error === "script_changed" && result.script) setScript(result.script);
      if (!response.ok || !result.script) {
        setError(result.error && SCRIPT_ERRORS.has(result.error) ? result.error : "script_error");
        return;
      }
      setScript(result.script);
    } catch {
      setError("script_error");
    } finally {
      setBusy(false);
    }
  }, [journeyId, dayNumber]);

  useEffect(() => {
    if (script || requestedRef.current) return;
    requestedRef.current = true;
    void requestScript(null);
  }, [script, requestScript]);

  const chooseMode = (next: Mode) => {
    setMode(next);
    try { localStorage.setItem(MODE_KEY, next); } catch { /* the choice lasts for this visit */ }
  };

  const rewrite = async () => {
    if (busy) return;
    const confirmed = await confirm({
      title: "Rewrite the script?",
      message: "AI writes a new script on the same topic. The current one is replaced.",
      confirmLabel: "Rewrite",
      cancelLabel: "Keep it",
    });
    if (confirmed) void requestScript(script);
  };

  // While the script is written or rewritten, a take would be scored against a script the speaker
  // never saw, so Record waits for it; the motion layer dims it until the script is in.
  const waiting = busy || !script;
  const record = {
    href: `/journeys/${journeyId}/day/${dayNumber}/record?kind=${mode}`,
    "aria-disabled": waiting ? true : undefined,
    onClick: (event: MouseEvent<HTMLAnchorElement>) => { if (waiting) event.preventDefault(); },
  };
  const dayLabel = `Day ${dayNumber} of ${days}`;
  const paragraphs = script.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph}</p>);
  const units = script ? scriptUnitsLabel(countSpokenUnits(script, language), unit) : "";
  // The chips pop in with a new script; a rewritten script's count rolls in (keyed by its words).
  const chips = script && (
    <span className="row m-chips" style={{ "--gap": "6px" }}>
      <span className="chip"><span key={units} className="m-roll">{units}</span></span>
      <span className="chip">{formatDuration(takeSeconds * 1000)}</span>
    </span>
  );
  // A failure sits right above the action that tries again: Rewrite when a script is shown, otherwise
  // "Try again" inside the card. While the script is on its way the card breathes in its place; while it
  // is rewritten the old one steps back, and the card eases to the height of whatever comes in.
  const failed = Boolean(error && !busy);
  const failure = failed ? <ErrorLine>{sessionErrorMessage(error ?? "")}</ErrorLine> : null;
  const glide = useHeightGlide(`${failed}:${script}`);
  const scriptBody = script
    ? <div key={script} className={busy ? "script m-in is-rewriting" : "script m-in"} lang={language}>{paragraphs}</div>
    : failure
      ? (
        <div className="stack" style={{ "--gap": "14px" }}>
          {failure}
          <button className="btn btn-line btn-sm" type="button" style={{ alignSelf: "flex-start" }} onClick={() => void requestScript(null)}>
            <RefreshIcon className="is-s" />Try again
          </button>
        </div>
      )
      : <div className="script" aria-hidden="true">{SCRIPT_PLACEHOLDER}</div>;
  const rewriteButton = script && !hasTakes && (
    <>
      {failure}
      <button
        className="btn btn-quiet btn-sm"
        type="button"
        style={{ alignSelf: "flex-start", marginLeft: "-12px" }}
        disabled={busy}
        aria-busy={busy || undefined}
        onClick={() => void rewrite()}
      >
        <RefreshIcon className="is-s" />Rewrite
      </button>
    </>
  );
  const modes = <Seg options={MODES} value={mode} onChange={chooseMode} label="Recording mode" />;
  // The coach's note comes into focus word by word, as the coach's words do on Feedback.
  const tiles = (padding: string): ReactNode => (
    <>
      <div className="card" style={{ padding }}>
        <p className="title">{withLabel("Today's skill", skill)}</p>
      </div>
      {coachNote && (
        <div className="card" style={{ padding }}>
          <p className="title"><RevealText text={withLabel("Coach", coachNote)} /></p>
        </div>
      )}
    </>
  );

  return (
    <>
      <div className="s30 phone only-phone">
        <SessionBar backHref="/today" backLabel="Today" label={dayLabel} />
        <Rundown steps={SESSION_STEPS} current={0} label="Session steps" />

        <main className="screen" style={{ "--gap": "28px", paddingTop: "26px" }}>
          <h1 className="display d-l"><RevealText text={title} /></h1>

          <section className="stack pp-pair" style={{ "--gap": "2px" }}>
            {tiles("16px 20px")}
          </section>

          <section className="stack" style={{ "--gap": "12px" }} aria-labelledby="script-title">
            <div className="row between">
              <h2 id="script-title" className="display d-s">Your script</h2>
              {chips}
            </div>
            <div ref={glide} className="card" style={{ padding: "24px 22px 26px" }} aria-busy={!script && !failure}>
              {scriptBody}
            </div>
            {rewriteButton}
          </section>
        </main>

        <div className="dock is-sticky">
          {modes}
          <Link className="btn btn-air btn-lg btn-block m-sheen" {...record}>Record</Link>
        </div>
      </div>

      <div className="s30 only-desk">
        <header className="dp-top">
          <Link className="btn btn-quiet btn-sm" href="/today"><ChevronLeftIcon className="is-s" />Today</Link>
          <Rundown steps={SESSION_STEPS} current={0} label="Session steps" />
          <span className="label">{dayLabel}</span>
        </header>

        <main className="a-main stack" style={{ "--gap": "28px" }}>
          <h1 className="display dp-title"><RevealText text={title} /></h1>

          <div className="a-cols dp-cols">
            <section className="stack" style={{ "--gap": "12px" }} aria-labelledby="dp-script-title">
              <div className="row between">
                <h2 id="dp-script-title" className="display d-s">Your script</h2>
                {chips}
              </div>
              <div ref={glide} className="card dp-script" aria-busy={!script && !failure}>
                {scriptBody}
              </div>
              {rewriteButton}
            </section>

            <div className="dp-side">
              <section className="stack dp-pair" style={{ "--gap": "2px" }}>
                {tiles("18px 22px")}
              </section>
              <div className="stack" style={{ "--gap": "10px" }}>
                {modes}
                <Link className="btn btn-air btn-lg btn-block m-sheen" {...record}>Record</Link>
              </div>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
