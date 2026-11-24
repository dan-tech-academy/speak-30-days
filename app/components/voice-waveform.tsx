"use client";

import { useEffect, useRef } from "react";

const BAR_WIDTH = 3;
const BAR_GAP = 2;
const SAMPLE_MS = 45;

type Props = {
  stream: MediaStream | null;
  active: boolean;
  label: string;
};

export function VoiceWaveform({ stream, active, label }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(active);
  const contextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    activeRef.current = active;
    if (active) void contextRef.current?.resume().catch(() => undefined);
  }, [active]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !stream || stream.getAudioTracks().length === 0) return;
    let context: AudioContext;
    try { context = new AudioContext(); } catch { return; }
    contextRef.current = context;
    void context.resume().catch(() => undefined);
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.2;
    const source = context.createMediaStreamSource(stream);
    source.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const history: number[] = [];
    let frame = 0;
    let lastSampleAt = 0;
    let smoothed = 0;

    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      const ratio = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      const capacity = Math.max(1, Math.floor(width / (BAR_WIDTH + BAR_GAP)));
      if (time - lastSampleAt >= SAMPLE_MS) {
        lastSampleAt = time;
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const value of samples) sum += value * value;
        const rms = Math.sqrt(sum / samples.length);
        const level = Math.min(1, Math.max(0, (20 * Math.log10(rms + 1e-8) + 60) / 50));
        smoothed = level > smoothed ? level : smoothed * 0.6 + level * 0.4;
        history.push(smoothed);
      }
      while (history.length > capacity) history.shift();

      const graphics = canvas.getContext("2d");
      if (!graphics) return;
      graphics.setTransform(ratio, 0, 0, ratio, 0, 0);
      graphics.clearRect(0, 0, width, height);
      const recording = activeRef.current;
      const middle = height / 2;
      const offset = width - history.length * (BAR_WIDTH + BAR_GAP);
      history.forEach((value, index) => {
        const age = (history.length - 1 - index) / capacity;
        const barHeight = Math.max(2, value * (height - 4));
        const alpha = recording ? 1 - age * 0.65 : 0.45 - age * 0.25;
        graphics.fillStyle = recording ? `rgba(133, 208, 154, ${alpha})` : `rgba(214, 230, 218, ${alpha})`;
        const x = offset + index * (BAR_WIDTH + BAR_GAP);
        graphics.beginPath();
        graphics.roundRect(x, middle - barHeight / 2, BAR_WIDTH, barHeight, BAR_WIDTH / 2);
        graphics.fill();
      });
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      source.disconnect();
      contextRef.current = null;
      void context.close().catch(() => undefined);
    };
  }, [stream]);

  return <canvas ref={canvasRef} className={`voice-waveform ${active ? "active" : ""}`} role="img" aria-label={label} data-testid="voice-waveform" />;
}
