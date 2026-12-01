"use client";

import { useEffect, useRef, useState } from "react";
import { WAVE_BARS } from "@/lib/session-format";
import { prefersReducedMotion } from "./motion";
import { flowingWavePath } from "./voice-waveform";

/* The landing page's stage plays a take: the clock runs, the teleprompter follows a voice word by word and
   the voice wave moves. With reduced motion it stays the still frame the design draws. */

const WORD_MS = 420;
const REST_MS = 1600;
const SAMPLE_MS = 60;

/** The REC chip: the dot breathes and the clock counts on from 00:44 toward the 01:30 target. */
export function DemoRecChip() {
  const [seconds, setSeconds] = useState(44);
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const timer = window.setInterval(() => setSeconds((current) => (current >= 90 ? 44 : current + 1)), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <span className="chip chip-over"><span className="tally is-live"></span>{`REC ${clock} / 01:30`}</span>
  );
}

/**
 * The teleprompter: the words already said dim, the current word lights up, and the line starts over after
 * a breath at its end. It begins where the design draws it, on "them".
 */
export function DemoPrompter({ text, start }: { text: string; start: number }) {
  const words = text.split(" ");
  const [now, setNow] = useState(start);
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    let timer = 0;
    const advance = (index: number) => {
      setNow(index);
      timer = window.setTimeout(() => advance(index + 1 < words.length ? index + 1 : 0), index + 1 < words.length ? WORD_MS : REST_MS);
    };
    timer = window.setTimeout(() => advance(start + 1), WORD_MS);
    return () => window.clearTimeout(timer);
  }, [start, words.length]);
  return (
    <div className="over prompter w-cam-prompter">
      {now > 0 && <span className="said">{words.slice(0, now).join(" ")}</span>}
      {now > 0 && " "}
      <span key={now} className="now">{words[now]}</span>
      {now + 1 < words.length && ` ${words.slice(now + 1).join(" ")}`}
    </div>
  );
}

/** A voice-like level: syllables a few times a second under a slower phrase swell. */
function voiceLevel(time: number): number {
  const syllables = Math.abs(Math.sin(time / 95)) * 0.65 + Math.abs(Math.sin(time / 37)) * 0.2;
  const phrase = 0.55 + 0.45 * Math.sin(time / 900);
  return Math.min(1, Math.max(0.08, syllables * phrase + (Math.random() - 0.5) * 0.12));
}

/** The voice wave, flowing every frame as the studio's does. */
export function DemoWave({ still }: { still: string }) {
  const pathRef = useRef<SVGPathElement>(null);
  useEffect(() => {
    const path = pathRef.current;
    if (!path || prefersReducedMotion()) return undefined;
    const levels: number[] = [];
    let smoothed = 0;
    let lastSampleAt = 0;
    let frame = 0;
    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      const level = voiceLevel(time);
      smoothed = level > smoothed ? smoothed * 0.5 + level * 0.5 : smoothed * 0.88 + level * 0.12;
      if (time - lastSampleAt >= SAMPLE_MS) {
        levels.push(smoothed);
        if (levels.length > WAVE_BARS) levels.shift();
        lastSampleAt = time - lastSampleAt > SAMPLE_MS * 4 ? time : lastSampleAt + SAMPLE_MS;
      }
      path.setAttribute("d", flowingWavePath(levels, smoothed, Math.min(1, (time - lastSampleAt) / SAMPLE_MS)));
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <svg className="wave" viewBox="0 0 240 28" preserveAspectRatio="none" aria-hidden="true"><path ref={pathRef} d={still}></path></svg>
  );
}
