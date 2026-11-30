"use client";

// Superseded by the session screens (session-prep.tsx and the journey day routes); nothing imports it.
// Kept, English only, until the old screens are removed together after the port.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DayData } from "@/lib/practice-data";
import { formatCountdown, msUntilLocalMidnight } from "@/lib/format";
import { scriptStats } from "@/lib/speaking-rate";
import { aiLockedFor } from "@/lib/billing/ai-access";
import { useConfirm } from "./confirm-dialog";
import { RecordingPlayer } from "./recording-player";
import { usePrefetchScript } from "./use-prefetch-script";
import { ArrowLeftIcon, ArrowRightIcon, CameraIcon, ClockIcon, LockIcon, MicrophoneIcon, RefreshIcon, ScrollTextIcon, SparkleIcon } from "./icons";

type Mode = "video" | "audio";
const MODE_KEY = "s30_mode";

function scriptErrorMessage(code: string) {
  if (code === "ai_unavailable") return "AI is temporarily unavailable. Try again in a few minutes.";
  if (code === "ai_rate_limited") return "You've used today's AI allowance. Come back tomorrow.";
  if (code === "has_recordings") return "The script can't be rewritten once the day has takes.";
  return "Couldn't write the script right now. Please retry.";
}

function LockedDay({ data }: { data: DayData }) {
  const previous = data.day.day_number - 1;
  const unlocksTonight = Boolean(data.previous_completed_local_date && data.previous_completed_local_date === data.today);
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    if (!unlocksTonight) return;
    const update = () => setRemaining(msUntilLocalMidnight(data.viewer.timezone));
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, [data.viewer.timezone, unlocksTonight]);
  return (
    <main className="content content-narrow">
      <Link href="/dashboard" className="back-link"><ArrowLeftIcon size={16} />Plan</Link>
      <section className="card card-pad locked-card">
        <span className="locked-icon"><LockIcon size={22} /></span>
        <h1>{`Day ${data.day.day_number} is locked`}</h1>
        <p className="muted">{unlocksTonight
          ? `One lesson unlocks per day to build the habit. This one opens at midnight${remaining !== null ? ` — in ${formatCountdown(remaining)}` : ""}.`
          : previous >= 1 && !data.previous_completed_local_date
            ? `Finish day ${previous} first; this lesson opens the following day.`
            : "This lesson opens when you reach it in your plan."}</p>
        <Link className="button button-primary" href="/dashboard">Go to today's practice<ArrowRightIcon /></Link>
      </section>
    </main>
  );
}

export function DayView({ data, autoFeedbackId }: { data: DayData; autoFeedbackId: string | null }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [script, setScript] = useState(data.day.script ?? "");
  const [scriptBusy, setScriptBusy] = useState(false);
  const [scriptError, setScriptError] = useState("");
  const [mode, setMode] = useState<Mode>("video");
  const requestedRef = useRef(false);
  const locked = data.status === "locked";
  const dayNumber = data.day.day_number;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(MODE_KEY);
      if (saved === "audio" || saved === "video") setMode(saved);
    } catch { /* storage may be unavailable */ }
  }, []);

  useEffect(() => {
    if (!autoFeedbackId) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("feedback");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [autoFeedbackId]);

  const requestScript = useCallback(async (regenerate: boolean) => {
    setScriptBusy(true);
    setScriptError("");
    try {
      const response = await fetch(`/api/plan/days/${dayNumber}/script${regenerate ? "?regenerate=1" : ""}`, { method: "POST" });
      const result = await response.json() as { error?: string; script?: string };
      if (!response.ok || !result.script) throw new Error(result.error || "script_error");
      setScript(result.script);
    } catch (cause) {
      setScriptError(cause instanceof Error ? cause.message : "script_error");
    } finally {
      setScriptBusy(false);
    }
  }, [dayNumber]);

  useEffect(() => {
    if (locked || script || requestedRef.current) return;
    requestedRef.current = true;
    void requestScript(false);
  }, [locked, script, requestScript]);

  // Once today's take exists, warm up tomorrow's script so the next session opens instantly.
  const nextDayNumber = data.status === "completed" && dayNumber < data.total_days ? dayNumber + 1 : null;
  usePrefetchScript(nextDayNumber);

  if (locked) return <LockedDay data={data} />;

  const stats = script ? scriptStats(script, data.plan.language) : null;
  const chooseMode = (next: Mode) => {
    setMode(next);
    try { localStorage.setItem(MODE_KEY, next); } catch { /* ignore */ }
  };
  const coaching = data.coaching;

  return (
    <main className="content day-page">
      <nav className="day-nav" aria-label="Day navigation">
        <Link href="/dashboard" className="back-link"><ArrowLeftIcon size={16} />Plan</Link>
        <div className="day-nav-steps">
          {dayNumber > 1 && <Link href={`/day/${dayNumber - 1}`}>{`Day ${dayNumber - 1}`}</Link>}
        </div>
      </nav>

      <header className="day-head">
        <span className="eyebrow">{`Day ${dayNumber}, week ${data.day.week_number}: ${data.day.week_title}`}</span>
        <h1 className="section-title">{data.day.title}</h1>
        <p className="day-goal"><strong>Today's skill:</strong> {data.day.goal}</p>
        {data.status === "completed" && <span className="badge badge-brand">Completed</span>}
      </header>

      <div className="day-layout">
        <section className="card practice-card" aria-labelledby="practice-title">
          <h2 id="practice-title" className="card-title">{data.takes.length ? "Record another take" : "Ready to record"}</h2>
          <div className="segmented mode-switch" role="group" aria-label="Recording mode">
            <button type="button" aria-pressed={mode === "video"} onClick={() => chooseMode("video")}><CameraIcon />Video</button>
            <button type="button" aria-pressed={mode === "audio"} onClick={() => chooseMode("audio")}><MicrophoneIcon />Audio only</button>
          </div>
          <Link
            className={`button button-primary button-lg button-block${script && !scriptBusy ? "" : " disabled"}`}
            aria-disabled={!script || scriptBusy}
            href={script && !scriptBusy ? `/record?day=${dayNumber}&kind=${mode}` : "#"}
            onClick={(event) => { if (!script || scriptBusy) event.preventDefault(); }}
          >
            {mode === "video" ? <CameraIcon /> : <MicrophoneIcon />}Start recording
          </Link>
          <ul className="practice-tips">
            <li>Read the script aloud once before recording.</li>
            <li>Look at the lens and smile on the first line.</li>
            <li>If you stumble, keep going: AI reviews the whole take.</li>
          </ul>
          {!coaching.unlimited && (
            <p className="practice-quota"><SparkleIcon size={15} />{coaching.remaining > 0
              ? "Free plan: AI reviews your first recording."
              : <>Free AI review used. <Link href="/pricing">Upgrade to Pro</Link></>}</p>
          )}
        </section>

        <section className="card script-card" aria-labelledby="script-title">
          <header className="script-head">
            <h2 id="script-title" className="card-title"><ScrollTextIcon size={19} />Your script</h2>
            {script && !data.takes.length && (
              <button type="button" className="button button-quiet button-sm" disabled={scriptBusy} onClick={async () => {
                const ok = await confirm({
                  title: "Rewrite the script?",
                  message: "AI writes a new script on the same topic. The current one is replaced.",
                  confirmLabel: "Rewrite",
                  cancelLabel: "Keep it",
                });
                if (ok) void requestScript(true);
              }}><RefreshIcon />Rewrite</button>
            )}
          </header>
          {stats && (
            <p className="script-stats">
              <ClockIcon />
              {`${stats.units} ${stats.unit === "char" ? "characters" : "words"}, about ${stats.seconds}s at a natural pace`}
            </p>
          )}
          {scriptBusy && (
            <div className="script-loading" role="status">
              <p className="muted"><span className="spinner" />AI is writing your personal script… usually 20–40 seconds.</p>
              {[92, 100, 86, 97, 64].map((width, index) => <span key={index} className="skeleton" style={{ width: `${width}%` }} />)}
            </div>
          )}
          {scriptError && !scriptBusy && (
            <div className="stack">
              <p className="error">{scriptErrorMessage(scriptError)}</p>
              <button type="button" className="button button-secondary button-sm" onClick={() => void requestScript(Boolean(script) && scriptError !== "has_recordings")}><RefreshIcon />Retry</button>
            </div>
          )}
          {script && !scriptBusy && <p className="script-text" lang={data.plan.language}>{script}</p>}
          {script && <p className="hint">Read it verbatim, no memorising. The teleprompter follows your voice.</p>}
        </section>
      </div>

      <section className="takes" aria-labelledby="takes-title">
        <h2 id="takes-title" className="takes-title">{`Your takes (${data.takes.length})`}</h2>
        {!data.takes.length && <p className="muted">Your takes and AI feedback will appear here.</p>}
        {data.takes.map((recording, index) => (
          <RecordingPlayer
            key={recording.id}
            recording={recording}
            planLanguage={data.plan.language}
            timezone={data.viewer.timezone}
            isPro={data.viewer.is_pro}
            aiLocked={aiLockedFor(coaching, recording.id)}
            autoFeedback={recording.id === autoFeedbackId}
            lazyFeedback={index > 0 && recording.id !== autoFeedbackId}
            title={`Take ${data.takes.length - index}`}
            onDeleted={() => router.refresh()}
          />
        ))}
      </section>
    </main>
  );
}
