"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import {
  aboutChanges, checkLine, composeProfileText, failureRedirect, firstProfileBody, journeyRequestBody, missingStep, setupBar,
  stepPath, type AboutAnswers, type JourneyFlow,
} from "@/lib/onboarding-flow";
import { tokenizeScript } from "@/lib/script-align";
import type { DeviceProblem } from "./media-device-error";
import { deviceWords, findDeviceProblem } from "./media-device-error";
import { useJourneyDraft } from "./onboarding-draft";
import { byWidth, SetupPhoneTop, SetupTop, useWideLayout } from "./onboarding-layout";
import { RevealText } from "./reveal-text";
import { useVoiceFollow } from "./use-voice-follow";
import { CheckIcon, MicIcon, VideoIcon } from "./ui/icons";
import { Meter } from "./ui/meter";
import { Seg, type SegOption } from "./ui/seg";

type Mode = "video" | "audio";

/** Writing the journey: under way, done (Ready opens), or failed (its answers kept, "Try again"). */
type Writing = "writing" | "written" | "failed";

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
/** The live camera fills the frame where the board draws the figure, mirrored like a mirror. */
const LIVE_VIDEO = { objectFit: "cover", transform: "scaleX(-1)" } as const;
/** Until it plays, the picture stays out of sight, so that it fades in from nothing rather than from its first frame. */
const LIVE_VIDEO_WAITING = { ...LIVE_VIDEO, opacity: 0 } as const;
const PROMPTER_STYLE = { left: "10px", right: "10px", top: "10px", padding: "12px 16px 14px", fontSize: "19px" };
const CHECKS_STYLE = { left: "10px", right: "10px", bottom: "10px" };

type ApiResult = { ok: boolean; status: number; data: Record<string, unknown> };

async function send(url: string, method: "POST" | "PUT" | "PATCH", body: unknown): Promise<ApiResult> {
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
  return done ? <span className="mark"><CheckIcon className="m-check" /></span> : <span className="mark is-wait"></span>;
}

/** The crossed-out camera drawn where the picture would be while the browser gives no devices. */
function CameraOffIcon() {
  return (
    <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6.5" width="13" height="11" rx="3"></rect><path d="M16 10.5l5-3v9l-5-3z"></path><path d="M3.5 3.5l17 17"></path></svg>
  );
}

const FIGURE = <><ellipse cx="50" cy="38" rx="12.5" ry="15"></ellipse><rect x="45" y="50" width="10" height="13"></rect><path d="M10 100C10 77 27 62 50 62s40 15 40 38z"></path></>;

/**
 * OnbCheck, OnbCheckBlocked, OnbCheckNoDevice, OnbCheckFailed and their large-screen boards: the camera,
 * microphone and voice-following check that runs while the AI writes the journey. From the choices made
 * in the earlier steps it saves the profile answers (first journey) and sends the journey request, and
 * moves on to Ready once the journey is written. A refused camera or microphone shows the blocked state,
 * and a missing or busy one the no-device state; their "Try again" asks the browser again. A journey that
 * could not be written shows the failure, whose "Try again" sends the same request again while the
 * device check goes on. A later journey's bar has two steps, and its line starts a new journey.
 */
export function OnbCheckScreen({ flow, profile }: { flow: JourneyFlow; profile: { name: string | null; answers: AboutAnswers } | null }) {
  const wide = useWideLayout();
  const router = useRouter();
  const { draft, loaded, update, clear, latest } = useJourneyDraft();
  const [mode, setMode] = useState<Mode>("video");
  const [stream, setStream] = useState<MediaStream | null>(null);
  // Why the browser gave no camera or microphone, while it gives none.
  const [problem, setProblem] = useState<DeviceProblem | null>(null);
  // Each "Try again" of the blocked or no-device state asks the browser for the devices again.
  const [asks, setAsks] = useState(0);
  // From a "Try again" until the browser answers, which can take a while when it asks the person.
  const [asking, setAsking] = useState(false);
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [micClear, setMicClear] = useState(false);
  const [spoken, setSpoken] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [writing, setWriting] = useState<Writing>("writing");
  const started = useRef(false);
  const mounted = useRef(false);
  const inFlight = useRef(false);
  // The About answers of the profile stored when the check opened, null before there is one: About's changes
  // are saved against them.
  const storedAnswers = useRef<AboutAnswers | null>(profile?.answers ?? null);

  // ------------------------------------------------ The journey being written

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (writing !== "writing") return;
    const timer = window.setInterval(() => setElapsed((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, [writing]);

  const writeJourney = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    // The request's key is stored with the draft before it is sent, so a retry, a reload or Back while
    // the AI writes sends the same key and gets the journey already written instead of a second one.
    const current = latest.current.request_id ? latest.current : update({ request_id: crypto.randomUUID() });
    // A failure that another step must fix leads there; any other failure stays here, answers kept.
    const fail = (path: string | null) => {
      if (!mounted.current) return;
      if (path) router.replace(path);
      else setWriting("failed");
    };
    try {
      if (!current.choices) {
        if (mounted.current) router.replace(stepPath(flow, "setup"));
        return;
      }
      if (flow === "first" && current.about) {
        const stored = storedAnswers.current;
        if (!stored) {
          // The first profile: the AI writes it from the answers, and it is stored with the picks. A 409 means
          // it is stored already (a save whose answer was lost), so the check goes on.
          const text = composeProfileText(current.goals, current.about);
          const normalized = await send("/api/persona/normalize", "POST", { raw_text: text });
          if (!normalized.ok) return fail(failureRedirect(flow, "profile", normalized.status, errorCode(normalized)));
          const saved = await send("/api/persona", "PUT", firstProfileBody(current.goals, current.about, text, normalized.data.persona));
          if (!saved.ok && saved.status !== 409) return fail(failureRedirect(flow, "profile", saved.status, errorCode(saved)));
        } else {
          // A stored profile is never written by the AI again: About's changes are saved group by group, as
          // Me's dialog saves them, so whatever was written on Me stays.
          const changes = aboutChanges(stored, current.about);
          if (changes) {
            const saved = await send("/api/persona", "PATCH", changes);
            if (!saved.ok) return fail(failureRedirect(flow, "profile", saved.status, errorCode(saved)));
          }
        }
        // Saved: the draft lets the answers go, so a retry, a reload or Back reads the stored profile, and the
        // answers as typed are never sent again over the profile the AI wrote from them.
        update({ about: null });
      }
      // Only the first journey sets the account's time zone (owner, 2026-11-30): a later journey started
      // while travelling must not move the days and reminder of the journeys already running.
      const timezone = flow === "first" ? browserTimezone() : null;
      const created = await send("/api/journeys", "POST", journeyRequestBody(current, current.choices, timezone));
      if (!created.ok) return fail(failureRedirect(flow, "journey", created.status, errorCode(created)));
      const journey = created.data.journey as { id?: unknown } | undefined;
      // Day 1's script is written ahead, so Prep can show it at once (as the earlier onboarding did).
      if (typeof journey?.id === "string") {
        void fetch(`/api/journeys/${encodeURIComponent(journey.id)}/days/1/script?prefetch=1`, { method: "POST", keepalive: true })
          .catch(() => undefined);
      }
      clear();
      if (!mounted.current) return;
      setWriting("written");
      router.replace(stepPath(flow, "ready"));
    } catch {
      // No connection: the answers are still in this tab, so the failure offers to try again.
      fail(null);
    } finally {
      inFlight.current = false;
    }
  }, [clear, flow, latest, router, update]);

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

  function writeAgain() {
    setElapsed(0);
    setWriting("writing");
    void writeJourney();
  }

  const progress = writing === "written" ? 100 : Math.min(WRITING_CAP, Math.round((elapsed * 100) / WRITING_SECONDS));
  const minutes = String(Math.floor(elapsed / 60) % 100).padStart(2, "0");
  const seconds = String(elapsed % 60).padStart(2, "0");

  // ------------------------------------------------ Camera and microphone

  useEffect(() => {
    const devices = navigator.mediaDevices;
    if (!devices?.getUserMedia) return;
    let disposed = false;
    let opened: MediaStream | null = null;
    const video = mode === "video";
    const audio = { echoCancellation: true, noiseSuppression: true };
    devices.getUserMedia(video ? { video: { facingMode: "user" }, audio } : { audio })
      .then((media) => {
        if (disposed) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        opened = media;
        setProblem(null);
        setStream(media);
        setAsking(false);
      })
      .catch(async (cause: unknown) => {
        // A refusal shows the blocked state, a missing or busy device the no-device state; any other
        // failure has no board, so its checks wait.
        const found = await findDeviceProblem(cause, video, devices);
        if (disposed) return;
        setProblem(found);
        setAsking(false);
      });
    return () => {
      disposed = true;
      opened?.getTracks().forEach((track) => track.stop());
      setStream(null);
      setCameraOn(false);
    };
  }, [mode, asks]);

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
  const line = checkLine(flow, speaker);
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

  // ------------------------------------------------ The two layouts

  const prompter = (
    <>
      {said && <span className="said">{said}</span>}
      {said && now ? " " : null}
      {/* Keyed by its place in the line, so the highlight lights up afresh on every word. */}
      {now && <span key={wordsRead} className="now">{now}</span>}
      {ahead ? ` ${ahead}` : null}
    </>
  );

  // Only one layout is shown once the page runs, so the stream goes to one picture at a time.
  const video = mode === "video" && !problem && (
    <video
      ref={(element) => {
        if (element && element.srcObject !== stream) element.srcObject = stream;
      }}
      className={cameraOn ? "cam-fig m-in" : "cam-fig"}
      style={cameraOn ? LIVE_VIDEO : LIVE_VIDEO_WAITING}
      autoPlay
      muted
      playsInline
      aria-hidden="true"
      onPlaying={() => setCameraOn(true)}
    />
  );

  const checks = (
    <>
      <li><Mark done={cameraOn} />Camera is on</li>
      <li><Mark done={micClear} />Mic is clear<svg className="wave" viewBox="0 0 240 28" preserveAspectRatio="none" aria-hidden="true"><path d="M4 12v4M20 6v16M36 4v20M52 11v6M68 3v22M84 12v4M100 10v8M116 8v12M132 4v20M148 7v14M164 6v16M180 3v22M196 11v6M212 10v8M228 9v10"></path></svg></li>
      <li><Mark done={followed} />Text follows your voice</li>
    </>
  );

  // The progress line, or once writing failed, the failure and that the answers are kept. Each comes into
  // focus word by word; the failure rises in where the progress was, and the progress comes back on a retry.
  const status = (gaps: { writing: string; failed: string }): ReactNode => writing === "failed" ? (
    <section key="failed" className="stack m-in" style={{ "--gap": gaps.failed }}>
      <h1 className="title"><RevealText text="The AI couldn’t write your journey." /></h1>
      <p className="small muted">Your answers are saved.</p>
    </section>
  ) : (
    <section key="writing" className="stack" style={{ "--gap": gaps.writing }}>
      <div className="row between">
        <h1 className="title"><RevealText text="The AI is writing your journey" /></h1>
        <span className="timecode digits" role="timer" aria-label={`${minutes}:${seconds}`}>
          <b>{minutes[0]}</b><b>{minutes[1]}</b>:<b>{seconds[0]}</b><b>{seconds[1]}</b>
        </span>
      </div>
      <Meter
        className="m-shimmer"
        value={progress}
        label="Journey writing progress"
        progress={{ now: progress, max: 100 }}
        fillStyle={{ background: "var(--accent-text)" }}
      />
    </section>
  );

  // The panel drawn in place of the picture while the browser gives no devices: blocked, or a device
  // missing or in use. Its title labels it, with the boards' ids (chk-blocked, oc-nodevice, ...).
  const note = problem && deviceWords(problem);
  const noteId = (place: "chk" | "oc") => `${place}-${problem?.reason === "blocked" ? "blocked" : "nodevice"}`;
  const noteLines = (id: string, gap: string) => note && (
    <div className="stack" style={{ "--gap": gap }}>
      <h2 id={id} className="title">{note.title}</h2>
      <p className="small muted">{note.line}</p>
    </div>
  );
  const askAgain = (
    <button
      className="btn btn-line btn-block"
      type="button"
      aria-busy={asking || undefined}
      onClick={() => {
        setAsking(true);
        setAsks((count) => count + 1);
      }}
    >
      Try again
    </button>
  );
  const bar = setupBar(flow, "check");

  const modes = <Seg options={MODES} value={mode} onChange={setMode} label="Recording mode" />;

  // While writing, the action shows its progress and moves on by itself; after a failure it retries.
  const action = writing === "failed" ? (
    <button className="btn btn-air btn-lg btn-block" type="button" onClick={writeAgain}>Try again</button>
  ) : (
    <a
      className="btn btn-line btn-block m-status m-glow"
      href={stepPath(flow, "ready")}
      aria-disabled="true"
      style={{ color: "var(--ink-3)", cursor: "default" }}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => event.preventDefault()}
    >
      {`Writing your journey ${progress}%`}
    </a>
  );

  const phone = (
    <div className="s30 phone is-studio only-phone">
      <SetupPhoneTop bar={bar} />

      <main className="screen" style={{ "--gap": "14px", padding: "20px 20px 20px" }}>
        {status({ writing: "10px", failed: "4px" })}

        <div className="cam grow" style={{ minHeight: "0" }}>
          {note ? (
            <>
              <span className="over cam-off" role="img" aria-label="No camera picture"><CameraOffIcon /></span>
              <section className="over chk-off" style={CHECKS_STYLE} aria-labelledby={noteId("chk")}>
                {noteLines(noteId("chk"), "4px")}
                {askAgain}
              </section>
            </>
          ) : (
            <>
              <svg className="cam-fig" viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice" aria-hidden="true">{FIGURE}</svg>
              {video}
              <p className="over prompter" style={PROMPTER_STYLE}>{prompter}</p>
              <ul className="over chk" style={CHECKS_STYLE} aria-label="Device check">{checks}</ul>
            </>
          )}
        </div>

        {modes}
        {action}
      </main>
    </div>
  );

  // The large screen: the studio's camera stage, with the checklist in the side panel.
  const desk = (
    <div className="s30 is-studio only-desk">
      <div className="oc-shell">
        <SetupTop bar={bar} />

        <main className="oc-body">
          <section className="cam oc-stage" aria-label="Your camera">
            {note ? (
              <span className="over oc-off" role="img" aria-label="No camera picture"><CameraOffIcon /></span>
            ) : (
              <>
                <svg className="cam-fig" style={{ inset: "auto 0 0 0", height: "70%" }} viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet" aria-hidden="true">{FIGURE}</svg>
                {video}
                <p className="over prompter oc-prompter">{prompter}</p>
              </>
            )}
          </section>

          <aside className="oc-rail" aria-label="Device check">
            {status({ writing: "12px", failed: "6px" })}

            {note ? (
              <section className="stack oc-mid" style={{ "--gap": "18px" }} aria-labelledby={noteId("oc")}>
                {noteLines(noteId("oc"), "6px")}
                {askAgain}
              </section>
            ) : (
              <ul className="oc-list oc-mid" aria-label="Device check">{checks}</ul>
            )}

            <div className="stack oc-controls" style={{ "--gap": "14px" }}>
              {modes}
              {action}
            </div>
          </aside>
        </main>
      </div>
    </div>
  );

  return byWidth(wide, phone, desk);
}
