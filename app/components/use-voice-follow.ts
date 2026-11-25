"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { advanceCursor, tokenizeSpoken } from "@/lib/script-align";
import { isCharacterRate } from "@/lib/speech-metrics";

type SpeechRecognitionAlternativeLike = { transcript: string };
type SpeechRecognitionResultLike = {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
};
type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
};
type SpeechRecognitionErrorLike = { error: string };
type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;
type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

const DEFAULT_RECOGNITION_LOCALES: Record<string, string> = {
  vi: "vi-VN",
  en: "en-US",
  ja: "ja-JP",
  zh: "zh-CN",
  ko: "ko-KR",
  th: "th-TH",
  fr: "fr-FR",
  es: "es-ES",
  de: "de-DE",
  pt: "pt-BR",
  id: "id-ID",
  it: "it-IT",
  ru: "ru-RU",
  tr: "tr-TR",
  pl: "pl-PL",
  nl: "nl-NL",
  sv: "sv-SE",
  ms: "ms-MY",
  ar: "ar-SA",
  hi: "hi-IN",
};

export function speechRecognitionLocale(language: string) {
  const value = language.trim();
  if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/i.test(value)) return null;
  const base = value.split("-")[0].toLowerCase();
  return value.includes("-") ? value : DEFAULT_RECOGNITION_LOCALES[base] ?? value;
}

function speechRecognitionAllowed() {
  const userAgent = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/i.test(userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const safari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(userAgent);
  return !ios && !safari;
}

type Options = {
  active: boolean;
  audioContext: AudioContext | null;
  language: string;
  seedCursor?: () => number;
  scriptNorms: string[];
  stream: MediaStream | null;
};

export function useVoiceFollow({ active, audioContext, language, seedCursor, scriptNorms, stream }: Options) {
  const [cursor, setCursor] = useState(0);
  const [recognitionActive, setRecognitionActive] = useState(false);
  const [fallback, setFallback] = useState(true);
  const [following, setFollowing] = useState<"voice" | "volume">("volume");
  const cursorRef = useRef(0);
  const speakingRef = useRef(false);
  const lastResultAtRef = useRef(0);
  const recognitionActiveRef = useRef(false);
  const fallbackRef = useRef(true);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const restartTimerRef = useRef<number | null>(null);
  const recordingRef = useRef(false);
  const shouldRecognizeRef = useRef(false);
  const activationRef = useRef(false);
  const seedCursorRef = useRef(seedCursor);
  seedCursorRef.current = seedCursor;

  useEffect(() => {
    const updateFollowing = () => {
      const lastResultAt = lastResultAtRef.current;
      setFollowing(active && recognitionActiveRef.current && lastResultAt > 0
        && performance.now() - lastResultAt <= 2500 ? "voice" : "volume");
    };
    updateFollowing();
    if (!active) return;
    const interval = window.setInterval(updateFollowing, 500);
    return () => window.clearInterval(interval);
  }, [active, recognitionActive]);

  const stop = useCallback(() => {
    recordingRef.current = false;
    shouldRecognizeRef.current = false;
    speakingRef.current = false;
    if (restartTimerRef.current !== null) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      recognition.onstart = null;
      recognition.onresult = null;
      recognition.onend = null;
      recognition.onerror = null;
      try { recognition.stop(); } catch { /* already stopped */ }
    }
    recognitionActiveRef.current = false;
    fallbackRef.current = true;
    setRecognitionActive(false);
    setFallback(true);
  }, []);

  const reset = useCallback(() => {
    stop();
    cursorRef.current = 0;
    lastResultAtRef.current = 0;
    speakingRef.current = false;
    setCursor(0);
    setFallback(true);
  }, [stop]);

  useEffect(() => {
    if (!active) {
      activationRef.current = false;
      stop();
      return;
    }

    if (!activationRef.current) {
      const seededCursor = seedCursorRef.current?.() ?? 0;
      const initialCursor = Math.max(0, Math.min(scriptNorms.length, Math.floor(seededCursor)));
      cursorRef.current = initialCursor;
      setCursor(initialCursor);
      activationRef.current = true;
    }
    recordingRef.current = true;
    shouldRecognizeRef.current = false;
    speakingRef.current = false;
    lastResultAtRef.current = 0;
    recognitionActiveRef.current = false;
    fallbackRef.current = true;
    setRecognitionActive(false);
    setFallback(true);
    let source: MediaStreamAudioSourceNode | null = null;
    let analyser: AnalyserNode | null = null;
    let vadFrame = 0;
    const noiseSamples: { at: number; rms: number }[] = [];
    let lastVoiceAt = Number.NEGATIVE_INFINITY;

    const audioTracks = stream?.getAudioTracks() ?? [];
    if (audioTracks.length && audioContext) {
      try {
        const analyserNode = audioContext.createAnalyser();
        analyserNode.fftSize = 1024;
        analyserNode.smoothingTimeConstant = 0.2;
        source = audioContext.createMediaStreamSource(stream!);
        source.connect(analyserNode);
        analyser = analyserNode;
        const samples = new Float32Array(analyserNode.fftSize);

        const sampleAudio = (time: number) => {
          if (!recordingRef.current || !analyser) {
            speakingRef.current = false;
            return;
          }
          vadFrame = requestAnimationFrame(sampleAudio);
          analyser.getFloatTimeDomainData(samples);
          let sum = 0;
          for (const sample of samples) sum += sample * sample;
          const rms = Math.sqrt(sum / samples.length);
          while (noiseSamples.length && time - noiseSamples[0].at > 2000) noiseSamples.shift();
          const noiseFloor = noiseSamples.length
            ? Math.min(...noiseSamples.map((sample) => sample.rms))
            : 0;
          const threshold = Math.max(0.02, noiseFloor * 2.5);
          if (rms > threshold) lastVoiceAt = time;
          speakingRef.current = rms > threshold || time - lastVoiceAt <= 350;
          noiseSamples.push({ at: time, rms });
        };
        vadFrame = requestAnimationFrame(sampleAudio);
      } catch {
        speakingRef.current = false;
      }
    }

    const locale = speechRecognitionLocale(language);
    if (locale && speechRecognitionAllowed()) {
      const recognitionWindow = window as SpeechRecognitionWindow;
      const Recognition = recognitionWindow.SpeechRecognition ?? recognitionWindow.webkitSpeechRecognition;
      if (Recognition) {
        try {
          const recognition = new Recognition();
          recognitionRef.current = recognition;
          shouldRecognizeRef.current = true;
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.maxAlternatives = 1;
          recognition.lang = locale;
          let finalTranscript = "";
          let restartTimes: number[] = [];

          const switchToFallback = () => {
            shouldRecognizeRef.current = false;
            if (restartTimerRef.current !== null) {
              clearTimeout(restartTimerRef.current);
              restartTimerRef.current = null;
            }
            const current = recognitionRef.current;
            recognitionRef.current = null;
            if (current) {
              current.onstart = null;
              current.onresult = null;
              current.onend = null;
              current.onerror = null;
              try { current.abort(); } catch { /* already stopped */ }
            }
            recognitionActiveRef.current = false;
            fallbackRef.current = true;
            setRecognitionActive(false);
            setFallback(true);
          };

          recognition.onstart = () => {
            if (!recordingRef.current || !shouldRecognizeRef.current) return;
            recognitionActiveRef.current = true;
            fallbackRef.current = false;
            setRecognitionActive(true);
            setFallback(false);
          };
          recognition.onresult = (event) => {
            if (!recordingRef.current || !shouldRecognizeRef.current) return;
            finalTranscript = "";
            let interimTranscript = "";
            for (let index = 0; index < event.results.length; index += 1) {
              const result = event.results[index];
              const transcript = result[0]?.transcript ?? "";
              if (result.isFinal) finalTranscript += `${transcript} `;
              else interimTranscript += `${transcript} `;
            }
            const finalSpoken = tokenizeSpoken(finalTranscript, language);
            let nextCursor = advanceCursor(scriptNorms, cursorRef.current, finalSpoken, language);
            if (interimTranscript.trim()) {
              const combinedSpoken = tokenizeSpoken(`${finalTranscript} ${interimTranscript}`, language);
              const interimWindow = isCharacterRate(language) ? 16 : 8;
              nextCursor = advanceCursor(scriptNorms, nextCursor, combinedSpoken, language, interimWindow);
            }
            cursorRef.current = nextCursor;
            setCursor(nextCursor);
            lastResultAtRef.current = performance.now();
          };
          recognition.onerror = (event) => {
            if (["not-allowed", "service-not-allowed", "language-not-supported", "network", "audio-capture"].includes(event.error)) {
              switchToFallback();
            }
          };
          recognition.onend = () => {
            if (!recordingRef.current || !shouldRecognizeRef.current) return;
            const now = performance.now();
            restartTimes = restartTimes.filter((time) => now - time < 60_000);
            if (restartTimes.length >= 10) {
              switchToFallback();
              return;
            }
            restartTimes.push(now);
            restartTimerRef.current = window.setTimeout(() => {
              restartTimerRef.current = null;
              if (!recordingRef.current || !shouldRecognizeRef.current) return;
              try {
                recognition.start();
              } catch {
                switchToFallback();
              }
            }, 250);
          };
          recognition.start();
          recognitionActiveRef.current = true;
          fallbackRef.current = false;
          setRecognitionActive(true);
          setFallback(false);
        } catch {
          recognitionRef.current = null;
          shouldRecognizeRef.current = false;
          recognitionActiveRef.current = false;
          fallbackRef.current = true;
          setRecognitionActive(false);
          setFallback(true);
        }
      }
    }

    return () => {
      recordingRef.current = false;
      shouldRecognizeRef.current = false;
      recognitionActiveRef.current = false;
      fallbackRef.current = true;
      if (restartTimerRef.current !== null) {
        clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (recognition) {
        recognition.onstart = null;
        recognition.onresult = null;
        recognition.onend = null;
        recognition.onerror = null;
        try { recognition.stop(); } catch { /* already stopped */ }
      }
      if (vadFrame) cancelAnimationFrame(vadFrame);
      speakingRef.current = false;
      source?.disconnect();
    };
  }, [active, audioContext, language, scriptNorms, stop, stream]);

  return {
    cursor,
    cursorRef,
    speakingRef,
    lastResultAtRef,
    recognitionActive,
    recognitionActiveRef,
    fallback,
    fallbackRef,
    following,
    stop,
    reset,
  };
}
