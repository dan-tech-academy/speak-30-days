"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  composeProfileText, journeyRequestBody, missingStep, pathAfterFailure, stepPath, type JourneyFlow,
} from "@/lib/onboarding-flow";
import { tokenizeScript } from "@/lib/script-align";
import { useJourneyDraft } from "./onboarding-draft";
import { useVoiceFollow } from "./use-voice-follow";
import { AppBar } from "./ui/app-bar";
import { CheckIcon, MicIcon, VideoIcon } from "./ui/icons";
import { Meter } from "./ui/meter";
import { Rundown, SETUP_STEPS } from "./ui/rundown";
import { Seg, type SegOption } from "./ui/seg";

type Mode = "video" | "audio";

const MODES: ReadonlyArray<SegOption<Mode>> = [
  { value: "video", label: <><VideoIcon className="is-s" />Video</> },
  { value: "audio", label: <><MicIcon className="is-s" />Audio only</> },
];

/** Writing reports no progress of its own: as in the earlier onboarding, the bar fills over a minute and waits at 92%. */
const WRITING_SECONDS = 60;
const WRITING_CAP = 92;
/** Without speech recognition the line moves on one word for every 0.4 s of voice, as the teleprompter does by volume. */
const WORD_MS = 400;
const POLL_MS = 100;
/** The line is written in English, so it is followed in English. */
const LINE_LANGUAGE = "en";
/** The live camera fills the frame where the artboard draws the figure, mirrored like a mirror. */
const LIVE_VIDEO = { objectFit: "cover", transform: "scaleX(-1)" } as const;
const PROMPTER_STYLE = { left: "10px", right: "10px", top: "10px", padding: "12px 16px 14px", fontSize: "19px" };

type ApiResult = { ok: boolean; status: number; data: Record<string, unknown> };

async function send(url: string, method: "POST" | "PUT", body: unknown): Promise<ApiResult> {
  const response = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data: data && typeof data === "object" ? data as Record<string, unknown> : {} };
}

function errorCode(result: ApiResult): string | null {
  return typeof result.data.error === "string" ? result.data.error : null;
}

/** The browser's time zone, when it is one the server will accept. */
function browserTimezone(): string | null {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!zone) return null;
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return zone;
  } catch {
    return null;
  }
}

function Mark({ done }: { done: boolean }) {
  return done ? <span className="mark"><CheckIcon /></span> : <span className="mark is-wait"></span>;
}

/**
 * OnbCheck: the camera, microphone and voice-following check that runs while the AI writes the
 * journey. From the choices made in the earlier steps it sends the profile answers (first journey)
 * and the journey request, the same calls as the earlier onboarding, and moves on to Ready once the
 * journey is written.
 */
export function OnbCheckScreen({ flow, profile }: { flow: JourneyFlow; profile: { text: string; name: string | null } | null }) {
  const router = useRouter();
  const { draft, loaded, update, clear, latest } = useJourneyDraft();
  const [mode, setMode] = useState<Mode>("video");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [micClear, setMicClear] = useState(false);
  const [spoken, setSpoken] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [written, setWritten] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const started = useRef(false);
  const mounted = useRef(false);

  // ------------------------------------------------ The journey being written

  useEffect(() => {
    mounted.current = true;
    const timer = window.setInterval(() => setElapsed((seconds) => seconds + 1), 1000);
    return () => {
      mounted.current = false;
      window.clearInterval(timer);
    };
  }, []);

  const writeJourney = useCallback(async () => {
    // The request's key is stored with the draft before it is sent, so a reload or Back while the AI
    // writes sends the same key and gets the journey already written instead of a second one.
    const current = latest.current.request_id ? latest.current : update({ request_id: crypto.randomUUID() });
    // Writing failed: back to the step that fixes or retries it, every answer kept. The failure
    // state of this screen is not drawn yet.
    const leave = (path: string) => {
      if (mounted.current) router.replace(path);
    };
    if (!current.choices) return leave(stepPath(flow, "setup"));
    try {
      if (flow === "first" && current.about) {
        const text = composeProfileText(current.goals, current.about);
        if (text !== profile?.text) {
          const normalized = await send("/api/persona/normalize", "POST", { raw_text: text });
          if (!normalized.ok) return leave(pathAfterFailure(flow, "profile", normalized.status, errorCode(normalized)));
          const saved = await send("/api/persona", "PUT", { raw_text: text, persona: normalized.data.persona });
          if (!saved.ok) return leave(pathAfterFailure(flow, "profile", saved.status, errorCode(saved)));
        }
      }
      // Only the first journey sets the account's time zone (owner, 2026-11-30): a later journey started
      // while travelling must not move the days and reminder of the journeys already running.
      const timezone = flow === "first" ? browserTimezone() : null;
      const created = await send("/api/journeys", "POST", journeyRequestBody(current, current.choices, timezone));
      if (!created.ok) return leave(pathAfterFailure(flow, "journey", created.status, errorCode(created)));
      const journey = created.data.journey as { id?: unknown } | undefined;
      // Day 1's script is written ahead, so Prep can show it at once (as the earlier onboarding did).
      if (typeof journey?.id === "string") {
        void fetch(`/api/journeys/${encodeURIComponent(journey.id)}/days/1/script?prefetch=1`, { method: "POST", keepalive: true })
          .catch(() => undefined);
      }
      clear();
      setWritten(true);
      if (mounted.current) router.replace(stepPath(flow, "ready"));
    } catch {
      leave(stepPath(flow, "setup"));
    }
  }, [clear, flow, latest, profile, router, update]);

  useEffect(() => {
    if (!loaded || started.current) return;
    const current = latest.current;
    const missing = missingStep(flow, current, profile !== null);
    if (!missing) {
      started.current = true;
      void writeJourney();
    } else if (current.goals.length || current.about || current.choices) {
      // A setup left half done goes back to the step it misses.
      started.current = true;
      router.replace(stepPath(flow, missing));
    }
    // With no setup in this tab at all (the address opened on its own) the device check runs alone.
  }, [flow, latest, loaded, profile, router, writeJourney]);

  const progress = written ? 100 : Math.min(WRITING_CAP, Math.round((elapsed * 100) / WRITING_SECONDS));
  const minutes = String(Math.floor(elapsed / 60) % 100).padStart(2, "0");
  const seconds = String(elapsed % 60).padStart(2, "0");

  // ------------------------------------------------ Camera and microphone

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) return;
    let disposed = false;
    let opened: MediaStream | null = null;
    const audio = { echoCancellation: true, noiseSuppression: true };
    navigator.mediaDevices.getUserMedia(mode === "video" ? { video: { facingMode: "user" }, audio } : { audio })
      .then((media) => {
        if (disposed) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        opened = media;
        setStream(media);
      })
      .catch(() => {
        // Blocked or missing devices leave their checks waiting; that state is not drawn yet.
      });
    return () => {
      disposed = true;
      opened?.getTracks().forEach((track) => track.stop());
      setStream(null);
      setCameraOn(false);
    };
  }, [mode]);

  useEffect(() => {
    streamRef.current = stream;
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);

  const attachVideo = useCallback((element: HTMLVideoElement | null) => {
    videoRef.current = element;
    if (element) element.srcObject = streamRef.current;
  }, []);

  useEffect(() => {
    if (!stream || typeof window.AudioContext !== "function") return;
    const context = new window.AudioContext();
    // A context opened without a tap may wait for one before it hears anything.
    const wake = () => void context.resume().catch(() => undefined);
    wake();
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    setAudioContext(context);
    return () => {
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
      setAudioContext(null);
      void context.close().catch(() => undefined);
    };
  }, [stream]);

  // ------------------------------------------------ The line read to the camera

  const speaker = (flow === "first" ? draft.about?.name.trim() : "") || profile?.name || "";
  const line = speaker ? `Hello, I'm ${speaker}. This is my first day on camera.` : "Hello. This is my first day on camera.";
  const tokens = useMemo(() => tokenizeScript(line, LINE_LANGUAGE), [line]);
  const norms = useMemo(() => tokens.map((token) => token.norm), [tokens]);
  const follow = useVoiceFollow({ active: Boolean(stream && audioContext), audioContext, language: LINE_LANGUAGE, scriptNorms: norms, stream });

  useEffect(() => {
    if (!stream) return;
    let voiceMs = 0;
    const timer = window.setInterval(() => {
      if (!follow.speakingRef.current) return;
      setMicClear(true);
      if (!follow.fallbackRef.current) return;
      voiceMs += POLL_MS;
      if (voiceMs >= WORD_MS) {
        voiceMs -= WORD_MS;
        setSpoken((count) => Math.min(norms.length, count + 1));
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [follow.fallbackRef, follow.speakingRef, norms.length, stream]);

  const cursor = Math.max(follow.cursor, spoken);
  const followed = norms.length > 0 && cursor >= norms.length;
  const words = line.split(" ");
  const wordStarts = words.map((_, index) => words.slice(0, index).join(" ").length + (index ? 1 : 0));
  const wordsRead = cursor >= tokens.length
    ? words.length
    : wordStarts.filter((start) => start <= tokens[cursor].start).length - 1;
  const said = words.slice(0, wordsRead).join(" ");
  const now = words[wordsRead];
  const ahead = words.slice(wordsRead + 1).join(" ");

  return (
    <div className="s30 phone is-studio phone-column">
      <AppBar />
      <Rundown steps={SETUP_STEPS} current={SETUP_STEPS.length} label="All 3 setup steps done" />

      <main className="screen" style={{ "--gap": "14px", padding: "20px 20px 20px" }}>
        <section className="stack" style={{ "--gap": "10px" }}>
          <div className="row between">
            <h1 className="title">The AI is writing your journey</h1>
            <span className="timecode digits" role="timer" aria-label={`${minutes}:${seconds}`}>
              <b>{minutes[0]}</b><b>{minutes[1]}</b>:<b>{seconds[0]}</b><b>{seconds[1]}</b>
            </span>
          </div>
          <Meter
            value={progress}
            label="Journey writing progress"
            progress={{ now: progress, max: 100 }}
            fillStyle={{ background: "var(--accent-text)" }}
          />
        </section>

        <div className="cam grow" style={{ minHeight: "0" }}>
          <svg className="cam-fig" viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><ellipse cx="50" cy="38" rx="12.5" ry="15"></ellipse><rect x="45" y="50" width="10" height="13"></rect><path d="M10 100C10 77 27 62 50 62s40 15 40 38z"></path></svg>
          {mode === "video" && (
            <video ref={attachVideo} className="cam-fig" style={LIVE_VIDEO} autoPlay muted playsInline aria-hidden="true" onPlaying={() => setCameraOn(true)} />
          )}
          <p className="over prompter" style={PROMPTER_STYLE}>
            {said && <span className="said">{said}</span>}
            {said && now ? " " : null}
            {now && <span className="now">{now}</span>}
            {ahead ? ` ${ahead}` : null}
          </p>
          <ul className="over chk" style={{ left: "10px", right: "10px", bottom: "10px" }} aria-label="Device check">
            <li><Mark done={cameraOn} />Camera is on</li>
            <li><Mark done={micClear} />Mic is clear<svg className="wave" viewBox="0 0 240 28" preserveAspectRatio="none" aria-hidden="true"><path d="M4 12v4M20 6v16M36 4v20M52 11v6M68 3v22M84 12v4M100 10v8M116 8v12M132 4v20M148 7v14M164 6v16M180 3v22M196 11v6M212 10v8M228 9v10"></path></svg></li>
            <li><Mark done={followed} />Text follows your voice</li>
          </ul>
        </div>

        <Seg options={MODES} value={mode} onChange={setMode} label="Recording mode" />

        <a
          className="btn btn-line btn-block"
          href={stepPath(flow, "ready")}
          aria-disabled="true"
          style={{ color: "var(--ink-3)", cursor: "default" }}
          onClick={(event) => event.preventDefault()}
        >
          {`Writing your journey ${progress}%`}
        </a>
      </main>
    </div>
  );
}
