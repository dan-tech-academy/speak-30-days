"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { WAVE_BARS, wavePath } from "@/lib/session-format";

const SAMPLE_MS = 60;
const SILENT_PATH = wavePath([]);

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

    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      if (time - lastSampleAt < SAMPLE_MS) return;
      lastSampleAt = time;
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const value of samples) sum += value * value;
      const rms = Math.sqrt(sum / samples.length);
      // -60 dB and below is silence, -10 dB and above is a full stroke.
      const level = Math.min(1, Math.max(0, (20 * Math.log10(rms + 1e-8) + 60) / 50));
      smoothed = level > smoothed ? level : smoothed * 0.6 + level * 0.4;
      levels.push(smoothed);
      if (levels.length > WAVE_BARS) levels.shift();
      path.setAttribute("d", wavePath(levels));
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
