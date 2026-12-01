"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { WAVE_BARS, wavePath } from "@/lib/session-format";
import { prefersReducedMotion } from "./motion";

const SAMPLE_MS = 60;
const SILENT_PATH = wavePath([]);

/** One stroke of the wave at x, centred on the middle line: 4 units for silence up to 22 for a full level. */
function stroke(x: number, level: number): string {
  const height = 4 + Math.min(1, Math.max(0, level)) * 18;
  return `M${x.toFixed(2)} ${(14 - height / 2).toFixed(2)}v${height.toFixed(2)}`;
}

/**
 * The wave between two samples: the strokes glide left by the share of the sample interval that has
 * passed, and the live level enters from the right edge, so the wave flows every frame instead of
 * stepping sixteen times a second. At the next sample the live stroke becomes the newest one, in place.
 */
export function flowingWavePath(levels: readonly number[], live: number, phase: number): string {
  const shift = phase * 8;
  const first = WAVE_BARS - levels.length;
  let d = "";
  for (let slot = 0; slot < WAVE_BARS; slot += 1) {
    d += stroke(4 + slot * 8 - shift, slot < first ? 0 : levels[slot - first]);
  }
  return d + stroke(4 + WAVE_BARS * 8 - shift, live);
}

/**
 * The studio's voice wave: the artboards' 30 strokes, drawn from the microphone's level while the
 * person speaks, newest on the right. Decorative, so hidden from assistive technology as drawn.
 */
export function VoiceWaveform({ stream, style }: { stream: MediaStream | null; style?: CSSProperties }) {
  const pathRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const path = pathRef.current;
    if (!path || !stream || stream.getAudioTracks().length === 0 || typeof window.AudioContext !== "function") return;
    let context: AudioContext;
    try {
      context = new AudioContext();
    } catch {
      return;
    }
    // A page opened without a tap may start the audio suspended; the first tap or key wakes it.
    const resume = () => { if (context.state === "suspended") void context.resume().catch(() => undefined); };
    resume();
    window.addEventListener("pointerdown", resume);
    window.addEventListener("keydown", resume);
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.2;
    const source = context.createMediaStreamSource(stream);
    source.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const levels: number[] = [];
    let frame = 0;
    let lastSampleAt = 0;
    let smoothed = 0;
    // With reduced motion the wave keeps its plain steps; otherwise it flows every frame.
    const flowing = !prefersReducedMotion();

    const readLevel = () => {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const value of samples) sum += value * value;
      const rms = Math.sqrt(sum / samples.length);
      // -60 dB and below is silence, -10 dB and above is a full stroke.
      return Math.min(1, Math.max(0, (20 * Math.log10(rms + 1e-8) + 60) / 50));
    };

    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      if (!flowing) {
        if (time - lastSampleAt < SAMPLE_MS) return;
        lastSampleAt = time;
        const level = readLevel();
        smoothed = level > smoothed ? level : smoothed * 0.6 + level * 0.4;
        levels.push(smoothed);
        if (levels.length > WAVE_BARS) levels.shift();
        path.setAttribute("d", wavePath(levels));
        return;
      }
      // The live level rises at once and falls back softly, read on every frame.
      const level = readLevel();
      smoothed = level > smoothed ? level : smoothed * 0.86 + level * 0.14;
      if (time - lastSampleAt >= SAMPLE_MS) {
        levels.push(smoothed);
        if (levels.length > WAVE_BARS) levels.shift();
        // After a pause (a hidden tab) the wave restarts its interval instead of catching up at once.
        lastSampleAt = time - lastSampleAt > SAMPLE_MS * 4 ? time : lastSampleAt + SAMPLE_MS;
      }
      path.setAttribute("d", flowingWavePath(levels, smoothed, Math.min(1, (time - lastSampleAt) / SAMPLE_MS)));
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
      source.disconnect();
      path.setAttribute("d", SILENT_PATH);
      void context.close().catch(() => undefined);
    };
  }, [stream]);

  return (
    <svg className="wave" style={style} viewBox="0 0 240 28" preserveAspectRatio="none" aria-hidden="true">
      <path ref={pathRef} d={SILENT_PATH}></path>
    </svg>
  );
}
