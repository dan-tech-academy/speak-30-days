"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatDuration, withLabel } from "@/lib/format";
import { scriptUnitsLabel } from "@/lib/session-format";
import { countSpokenUnits } from "@/lib/speaking-rate";
import { useConfirm } from "./confirm-dialog";
import { MicIcon, RefreshIcon, VideoIcon } from "./ui/icons";
import { Rundown, SESSION_STEPS } from "./ui/rundown";
import { Seg } from "./ui/seg";
import { SessionBar } from "./ui/session-bar";
import { SessionAlert } from "./session-parts";

type Mode = "video" | "audio";
/** The recording mode last chosen in this browser. */
const MODE_KEY = "s30_mode";
const SCRIPT_ERRORS = new Set(["ai_unavailable", "ai_rate_limited", "has_recordings", "day_not_found"]);

const MODES = [
  { value: "video" as const, label: <><VideoIcon className="is-s" />Video</> },
  { value: "audio" as const, label: <><MicIcon className="is-s" />Audio only</> },
];

/**
 * Prep (drawn for the phone only): today's skill, the coach's note from the day before, the script,
 * and the choice of video or audio before "Record". On a large screen it sits in the centred phone
 * column until its large-screen board is approved.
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
  /** A day with takes keeps its script: the server refuses a rewrite. */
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
  const requestScript = useCallback(async (rewrite: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/journeys/${journeyId}/days/${dayNumber}/script${rewrite ? "?regenerate=1" : ""}`, { method: "POST" });
      const result = await response.json().catch(() => ({})) as { error?: string; script?: string };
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
    void requestScript(false);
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
    if (confirmed) void requestScript(true);
  };

  const paragraphs = script.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

  return (
    <div className="s30 phone phone-column">
      <SessionBar backHref="/today" backLabel="Today" label={`Day ${dayNumber} of ${days}`} />
      <Rundown steps={SESSION_STEPS} current={0} label="Session steps" />

      <main className="screen" style={{ "--gap": "28px", paddingTop: "26px" }}>
        <h1 className="display d-l">{title}</h1>

        <section className="stack pp-pair" style={{ "--gap": "2px" }}>
          <div className="card" style={{ padding: "16px 20px" }}>
            <p className="title">{withLabel("Today's skill", skill)}</p>
          </div>
          {coachNote && (
            <div className="card" style={{ padding: "16px 20px" }}>
              <p className="title">{withLabel("Coach", coachNote)}</p>
            </div>
          )}
        </section>

        <section className="stack" style={{ "--gap": "12px" }} aria-labelledby="script-title">
          <div className="row between">
            <h2 id="script-title" className="display d-s">Your script</h2>
            {script && (
              <span className="row" style={{ "--gap": "6px" }}>
                <span className="chip">{scriptUnitsLabel(countSpokenUnits(script, language), unit)}</span>
                <span className="chip">{formatDuration(takeSeconds * 1000)}</span>
              </span>
            )}
          </div>
          <div className="card" style={{ padding: "24px 22px 26px" }}>
            <div className="script" lang={language}>
              {paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            </div>
          </div>
          {script && !hasTakes && (
            <button
              className="btn btn-quiet btn-sm"
              type="button"
              style={{ alignSelf: "flex-start", marginLeft: "-12px" }}
              disabled={busy}
              onClick={() => void rewrite()}
            >
              <RefreshIcon className="is-s" />Rewrite
            </button>
          )}
        </section>
      </main>

      <div className="dock is-sticky">
        <Seg options={MODES} value={mode} onChange={chooseMode} label="Recording mode" />
        {/* While the script is written or rewritten, a take would be scored against a script the speaker
            never saw, so Record waits for it (the kit draws no disabled look, so nothing changes visually). */}
        <Link
          className="btn btn-air btn-lg btn-block"
          href={`/journeys/${journeyId}/day/${dayNumber}/record?kind=${mode}`}
          aria-disabled={busy || !script ? true : undefined}
          onClick={(event) => { if (busy || !script) event.preventDefault(); }}
        >
          Record
        </Link>
      </div>
      <SessionAlert code={error} />
    </div>
  );
}
