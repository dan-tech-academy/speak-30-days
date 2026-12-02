"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { tokenizeScript, type ScriptToken } from "@/lib/script-align";
import { MAX_PREVIEW_BYTES } from "@/lib/take-preview";
import { useConfirm } from "./confirm-dialog";
import { findDeviceProblem, type DeviceProblem } from "./media-device-error";
import { useVoiceFollow } from "./use-voice-follow";
import { SessionAlert } from "./session-parts";
import {
  SessionDeskStudio,
  SessionDeskStudioDeviceProblem,
  SessionStudio,
  SessionStudioDeviceProblem,
  type StudioProps,
  type TeleprompterControls,
} from "./session-studio";
import { SessionDeskReview, SessionReview, saveProblem, type ReviewProps } from "./session-review";
import { putWithProgress, savingPercent } from "./session-upload";
import { capturePreview, type PreviewCapture } from "./take-preview-capture";
import {
  DEFAULT_SETTINGS,
  DESK_TEXT_SIZE,
  PHONE_TEXT_SIZE,
  SCROLL_SPEED,
  SETTINGS_KEY,
  readSettings,
  scriptUnitsPerMinute,
  stepSetting,
  writeSettings,
  type TeleprompterSettings,
} from "./teleprompter-settings";

type Phase = "preview" | "recording" | "review" | "uploading";

/** A take stops by itself after five minutes. */
/** The count on the camera before a take starts. */
const COUNTDOWN_SECONDS = 3;
const MAX_RECORDING_SECONDS = 300;
/** A take shorter than this asks whether to record it again. */
const SHORT_TAKE_MS = 10_000;
/** Once the take is sent, the save waits this long at most for its GIF preview, which is ready long before. */
const PREVIEW_WAIT_MS = 3_000;
/** The large-screen layout (DeskStudio) from this width, as `only-desk` in app.css. */
const WIDE_QUERY = "(min-width: 900px)";
/** A camera or microphone request that failed in a way no board draws: a line for screen readers only. */
const CAMERA_FAILED = "camera_unavailable";

function subscribeToWidth(onChange: () => void) {
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True on a large screen, false on a phone, null while the server renders (it cannot know). */
function useWideLayout(): boolean | null {
  return useSyncExternalStore(subscribeToWidth, () => window.matchMedia(WIDE_QUERY).matches, () => null);
}

const KNOWN_SCRIPT_ERRORS = new Set(["ai_unavailable", "ai_rate_limited", "day_not_found"]);

/** The take's GIF preview once encoded, or null when there is none or it takes longer than PREVIEW_WAIT_MS. */
function settledPreview(preview: Promise<Blob | null> | null): Promise<Blob | null> {
  if (!preview) return Promise.resolve(null);
  return Promise.race([preview, new Promise<null>((resolve) => window.setTimeout(() => resolve(null), PREVIEW_WAIT_MS))]);
}

/**
 * Records one take of a day: the Studio (phone) or DeskStudio (large screen) while recording, then
 * Review or DeskReview. One instance owns the camera, so it opens once; the layout follows the window's
 * width. Recording starts as soon as the script and the camera are ready, since Prep's "Record" is the start.
 */
export function Recorder({
  journeyId,
  dayNumber,
  takeNumber,
  takeSeconds,
  language,
  initialScript,
  kind,
  isPro,
}: {
  journeyId: string;
  dayNumber: number;
  /** The number the take gets once saved ("Day 9, take 1"). */
  takeNumber: number;
  /** The journey's take length: the clock and the bars measure against it. */
  takeSeconds: number;
  /** The script's language, for following the voice and for the scroll speed. */
  language: string;
  initialScript: string | null;
  kind: "audio" | "video";
  /** A full storage's tile offers Pro to a Free member, and the journey's takes to a Pro member. */
  isPro: boolean;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const wide = useWideLayout();
  const prepHref = `/journeys/${journeyId}/day/${dayNumber}/prep`;
  const takesHref = `/journeys/${journeyId}/takes`;
  const takeLabel = `Day ${dayNumber}, take ${takeNumber}`;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const prompterRef = useRef<HTMLDivElement | null>(null);
  const tokenSpansRef = useRef<(HTMLSpanElement | null)[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const analysisMediaRef = useRef<MediaRecorder | null>(null);
  const analysisChunksRef = useRef<BlobPart[]>([]);
  const analysisBlobRef = useRef<Blob | null>(null);
  const analysisDoneRef = useRef<Promise<void> | null>(null);
  const resolveAnalysisDoneRef = useRef<(() => void) | null>(null);
  // A video take's GIF preview: sampled while recording, encoded once the take stops.
  const previewRef = useRef<PreviewCapture | null>(null);
  const previewGifRef = useRef<Promise<Blob | null> | null>(null);
  const frameRef = useRef<number | null>(null);
  const secondTimerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const elapsedMsRef = useRef(0);
  const lastFrameAtRef = useRef(0);
  const scrollOffsetRef = useRef(0);
  const blobUrlRef = useRef("");
  const navigatingRef = useRef(false);
  // The upload slot of a save that failed after the server opened it, so trying again reuses it.
  const pendingIdRef = useRef<string | null>(null);
  // Set while the recorder is on screen, so a save that ends after the person left does not pull them back.
  const mountedRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [script, setScript] = useState(initialScript ?? "");
  const [phase, setPhase] = useState<Phase>("preview");
  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);
  const [cameraAttempt, setCameraAttempt] = useState(0);
  // The browser gave no camera or microphone: a board with "Try again" replaces the studio.
  const [device, setDevice] = useState<DeviceProblem | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sentPercent, setSentPercent] = useState(0);
  // The save went through: Review says "Saved" while the take's page loads.
  const [saved, setSaved] = useState(false);
  const [settings, setSettings] = useState<TeleprompterSettings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pausedScroll, setPausedScroll] = useState(false);

  // The phase is read by timers and media callbacks, so it changes in the ref and the state together.
  const phaseRef = useRef<Phase>(phase);
  // Stop shows at once, while the recorder still hands over its last data (finishTake).
  const [stopping, setStopping] = useState(false);
  const goTo = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
    setStopping(false);
  }, []);

  const scriptTokens = useMemo(() => tokenizeScript(script, language), [script, language]);
  const scriptNorms = useMemo(() => scriptTokens.map((token) => token.norm), [scriptTokens]);
  const tokenRefs = useMemo(
    () => scriptTokens.map((_, index) => (element: HTMLSpanElement | null) => { tokenSpansRef.current[index] = element; }),
    [scriptTokens],
  );

  // The scroll loop reads these through refs: pausing, the mode, and the share of the script a minute
  // that the scroll speed covers.
  const pausedScrollRef = useRef(pausedScroll);
  const scrollModeRef = useRef(settings.scrollMode);
  const scriptPerMinuteRef = useRef(0);
  useEffect(() => {
    pausedScrollRef.current = pausedScroll;
    scrollModeRef.current = settings.scrollMode;
    scriptPerMinuteRef.current = scriptUnitsPerMinute(settings.wordsPerMinute, language) / Math.max(1, scriptTokens.length);
  }, [pausedScroll, settings.scrollMode, settings.wordsPerMinute, language, scriptTokens.length]);

  const seedVoiceCursor = useCallback(() => {
    const prompter = prompterRef.current;
    if (!prompter) return 0;
    const index = tokenSpansRef.current.findIndex((span) => span !== null && span.offsetTop >= prompter.scrollTop);
    return index < 0 ? 0 : index;
  }, []);

  const voiceFollow = useVoiceFollow({
    active: phase === "recording" && settings.scrollMode === "voice",
    audioContext: audioContextRef.current,
    language,
    seedCursor: seedVoiceCursor,
    scriptNorms,
    stream: liveStream,
  });

  const attachVideo = useCallback((element: HTMLVideoElement | null) => {
    videoRef.current = element;
    if (element && element.srcObject !== streamRef.current) element.srcObject = streamRef.current;
  }, []);

  // Teleprompter settings saved in this browser, and the script when the day has none yet.
  useEffect(() => {
    let cancelled = false;
    try {
      setSettings(readSettings(localStorage.getItem(SETTINGS_KEY)));
    } catch { /* storage may be unavailable; keep the defaults */ }
    setSettingsLoaded(true);
    if (!initialScript) {
      // The server claims the day while it writes, so this waits for a script Prep already asked for.
      fetch(`/api/journeys/${journeyId}/days/${dayNumber}/script`, { method: "POST" })
        .then(async (response) => {
          const output = await response.json().catch(() => ({})) as { error?: string; script?: string };
          if (cancelled) return;
          if (!response.ok || !output.script) {
            setError(output.error && KNOWN_SCRIPT_ERRORS.has(output.error) ? output.error : "script_error");
            return;
          }
          setScript(output.script);
        })
        .catch(() => { if (!cancelled) setError("script_error"); });
    }
    return () => { cancelled = true; };
  }, [initialScript, journeyId, dayNumber]);

  useEffect(() => {
    if (!settingsLoaded) return;
    try {
      localStorage.setItem(SETTINGS_KEY, writeSettings(localStorage.getItem(SETTINGS_KEY), settings));
    } catch { /* storage may be unavailable; the settings last for this visit */ }
  }, [settingsLoaded, settings]);

  // The camera (or the microphone alone) opens once the script is there, and stays open for retakes.
  // "Try again" on a refused, missing or busy device asks the browser once more; its board stays up
  // until the browser answers.
  useEffect(() => {
    if (!script || streamRef.current) return;
    const media = navigator.mediaDevices;
    if (!media?.getUserMedia) {
      setError("recording_unsupported");
      return;
    }
    let disposed = false;
    const video = kind === "video";
    const audio = { echoCancellation: true, noiseSuppression: true };
    media.getUserMedia(video
      ? { video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" }, audio }
      : { audio })
      .then((stream) => {
        if (disposed) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        setLiveStream(stream);
        setDevice(null);
        setError((current) => (current === CAMERA_FAILED ? null : current));
      })
      .catch(async (cause: unknown) => {
        const problem = await findDeviceProblem(cause, video, media);
        if (disposed) return;
        setDevice(problem);
        if (!problem) setError(CAMERA_FAILED);
      });
    return () => { disposed = true; };
  }, [script, kind, cameraAttempt]);

  // Everything the recorder holds is released when the person leaves; an unsaved take is dropped.
  useEffect(() => () => {
    if (mediaRef.current) {
      mediaRef.current.onstop = null;
      if (mediaRef.current.state !== "inactive") mediaRef.current.stop();
    }
    if (analysisMediaRef.current && analysisMediaRef.current.state !== "inactive") analysisMediaRef.current.stop();
    previewRef.current?.cancel();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    if (secondTimerRef.current !== null) clearInterval(secondTimerRef.current);
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    const audioContext = audioContextRef.current;
    audioContextRef.current = null;
    if (audioContext && audioContext.state !== "closed") void audioContext.close().catch(() => undefined);
  }, []);

  // Closing or reloading the tab while recording or saving asks first, with the browser's own prompt.
  useEffect(() => {
    if (phase !== "recording" && phase !== "uploading") return;
    const preventExit = (event: BeforeUnloadEvent) => {
      if (navigatingRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", preventExit);
    return () => window.removeEventListener("beforeunload", preventExit);
  }, [phase]);

  // A page opened without a tap may start the audio suspended; the first tap or key wakes it.
  useEffect(() => {
    const resume = () => {
      const context = audioContextRef.current;
      if (context?.state === "suspended") void context.resume().catch(() => undefined);
    };
    window.addEventListener("pointerdown", resume);
    window.addEventListener("keydown", resume);
    return () => {
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
    };
  }, []);

  function resetTeleprompter() {
    scrollOffsetRef.current = 0;
    voiceFollow.reset();
    if (prompterRef.current) prompterRef.current.scrollTop = 0;
  }

  function startAnalysisRecorder(stream: MediaStream) {
    analysisMediaRef.current = null;
    analysisBlobRef.current = null;
    analysisDoneRef.current = null;
    resolveAnalysisDoneRef.current = null;
    if (kind !== "video" || !stream.getAudioTracks().length) return;
    // A video take also records its sound alone, so the analysis does not need the whole video.
    try {
      const audioMime = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((type) => MediaRecorder.isTypeSupported(type));
      if (!audioMime) return;
      const analysisRecorder = new MediaRecorder(new MediaStream(stream.getAudioTracks()), { mimeType: audioMime, audioBitsPerSecond: 48_000 });
      analysisMediaRef.current = analysisRecorder;
      analysisChunksRef.current = [];
      analysisDoneRef.current = new Promise((resolve) => { resolveAnalysisDoneRef.current = resolve; });
      analysisRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) analysisChunksRef.current.push(event.data);
      };
      analysisRecorder.onstop = () => {
        analysisBlobRef.current = new Blob(analysisChunksRef.current, { type: analysisRecorder.mimeType || audioMime });
        resolveAnalysisDoneRef.current?.();
        resolveAnalysisDoneRef.current = null;
      };
      analysisRecorder.start(1000);
    } catch {
      analysisMediaRef.current = null;
      analysisBlobRef.current = null;
      resolveAnalysisDoneRef.current = null;
      analysisDoneRef.current = Promise.resolve();
    }
  }

  async function finishTake(recorder: MediaRecorder) {
    if (navigatingRef.current) return;
    // A recorder that stopped by itself (the camera unplugged, permission revoked) ends the take as
    // Stop does, so its length is measured and the clock stops.
    if (phaseRef.current === "recording") stopRecording();
    if (analysisMediaRef.current?.state === "recording") analysisMediaRef.current.stop();
    if (analysisDoneRef.current) await analysisDoneRef.current;
    const recorded = new Blob(chunksRef.current, { type: recorder.mimeType || (kind === "video" ? "video/webm" : "audio/webm") });
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    blobUrlRef.current = URL.createObjectURL(recorded);
    setBlob(recorded);
    goTo("review");
    if (elapsedMsRef.current < SHORT_TAKE_MS) {
      const shouldRetake = await confirm({
        title: "Recording under 10 seconds",
        message: "Retake for a fuller practice?",
        confirmLabel: "Retake",
        cancelLabel: "Keep this take",
      });
      if (shouldRetake) retake();
    }
  }

  function beginRecording() {
    const stream = streamRef.current;
    if (!stream || phaseRef.current !== "preview") return;
    try {
      if (!audioContextRef.current && typeof window.AudioContext === "function") audioContextRef.current = new window.AudioContext();
      if (audioContextRef.current?.state === "suspended") void audioContextRef.current.resume().catch(() => undefined);
    } catch { /* the voice still scrolls the text by the clock */ }
    resetTeleprompter();
    const preferred = kind === "video"
      ? ["video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
      : ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"];
    const options: MediaRecorderOptions = { audioBitsPerSecond: 64_000 };
    const mimeType = typeof MediaRecorder === "function" ? preferred.find((type) => MediaRecorder.isTypeSupported(type)) : undefined;
    if (mimeType) options.mimeType = mimeType;
    if (kind === "video") options.videoBitsPerSecond = 1_500_000;
    try {
      const recorder = new MediaRecorder(stream, options);
      mediaRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data); };
      recorder.onstop = () => { void finishTake(recorder); };
      recorder.start(1000);
      startAnalysisRecorder(stream);
    } catch {
      setError("recording_unsupported");
      return;
    }
    startedAtRef.current = Date.now();
    elapsedMsRef.current = 0;
    previewRef.current?.cancel();
    previewGifRef.current = null;
    previewRef.current = kind === "video" ? capturePreview(() => videoRef.current, startedAtRef.current) : null;
    lastFrameAtRef.current = 0;
    setElapsedSeconds(0);
    setPausedScroll(false);
    goTo("recording");
    secondTimerRef.current = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
      setElapsedSeconds(elapsed);
      if (elapsed >= MAX_RECORDING_SECONDS) stopRecording();
    }, 200);
  }

  function stopRecording() {
    if (phaseRef.current !== "recording") return;
    // The take moves to Review once the recorder hands over its last data (finishTake).
    phaseRef.current = "review";
    setStopping(true);
    if (secondTimerRef.current !== null) clearInterval(secondTimerRef.current);
    secondTimerRef.current = null;
    elapsedMsRef.current = Math.min(MAX_RECORDING_SECONDS * 1000, Date.now() - startedAtRef.current);
    // The GIF keeps what the camera showed up to Stop; it is encoded while Review comes in.
    previewGifRef.current = previewRef.current?.finish().catch(() => null) ?? null;
    setSettingsOpen(false);
    voiceFollow.stop();
    if (analysisMediaRef.current?.state === "recording") analysisMediaRef.current.stop();
    if (mediaRef.current?.state === "recording") mediaRef.current.stop();
  }

  function retake() {
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    blobUrlRef.current = "";
    analysisBlobRef.current = null;
    analysisChunksRef.current = [];
    analysisMediaRef.current = null;
    analysisDoneRef.current = null;
    previewRef.current?.cancel();
    previewRef.current = null;
    previewGifRef.current = null;
    // An upload slot opened for the take being dropped is not reused for the next one.
    pendingIdRef.current = null;
    setBlob(null);
    setError(null);
    setElapsedSeconds(0);
    goTo("preview");
  }

  // Recording starts once the camera is open, and again after "Retake", after a count of three on the
  // camera, so the speaker can settle and find the lens. beginRecording reads the latest state through
  // refs, so the effect only needs to run when one of these changes.
  const [countdown, setCountdown] = useState<number | null>(null);
  useEffect(() => {
    if (phase !== "preview" || !script || !liveStream) return undefined;
    let left = COUNTDOWN_SECONDS;
    setCountdown(left);
    const timer = window.setInterval(() => {
      left -= 1;
      if (left > 0) {
        setCountdown(left);
        return;
      }
      window.clearInterval(timer);
      setCountdown(null);
      beginRecording();
    }, 1000);
    return () => {
      window.clearInterval(timer);
      setCountdown(null);
    };
  }, [phase, script, liveStream]);

  async function upload() {
    if (!blob || phaseRef.current !== "review") return;
    goTo("uploading");
    setError(null);
    setSentPercent(0);
    setSaved(false);
    const mimeType = blob.type || (kind === "video" ? "video/webm" : "audio/webm");
    const analysisBlob = kind === "video" && analysisBlobRef.current?.size ? analysisBlobRef.current : null;
    // "Saving 64%" counts every byte the save sends: the take, then the sound alone for the analysis; the GIF
    // joins the count once it is sent, without moving the figure back.
    const analysisBytes = analysisBlob?.size ?? 0;
    const totalBytes = blob.size + analysisBytes;
    const failWith = (code: string) => {
      goTo("review");
      setError(code);
    };
    try {
      let id = pendingIdRef.current;
      if (!id) {
        const create = await fetch("/api/recordings", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ plan_id: journeyId, day_number: dayNumber, kind, mime_type: mimeType, size_bytes: blob.size }),
        });
        const created = await create.json().catch(() => ({})) as { id?: string; error?: string };
        if (!create.ok || !created.id) {
          failWith(created.error === "quota_exceeded" ? "quota_exceeded" : "recording_prepare_error");
          return;
        }
        id = created.id;
        pendingIdRef.current = id;
      }
      const saved = await putWithProgress(
        `/api/recordings/${id}/upload?duration_ms=${Math.round(elapsedMsRef.current)}`,
        blob,
        mimeType,
        (sent) => setSentPercent(savingPercent(sent, totalBytes)),
      );
      // A try after an answer that never arrived finds the take already saved, which is what it wanted.
      if (!saved.ok && saved.error !== "already_uploaded") {
        // The slot is gone (removed, or someone else's): the next try opens a new one.
        if (saved.status === 404) pendingIdRef.current = null;
        failWith(saved.error === "quota_exceeded" ? "quota_exceeded" : "recording_save_error");
        return;
      }
      pendingIdRef.current = null;
      if (analysisBlob) {
        // The sound alone speeds up the analysis; without it the analysis reads the video instead.
        try {
          const sidecar = await putWithProgress(
            `/api/recordings/${id}/analysis-audio`,
            analysisBlob,
            analysisBlob.type || "audio/webm",
            (sent) => setSentPercent(savingPercent(blob.size + sent, totalBytes)),
          );
          if (!sidecar.ok) console.error("Analysis audio upload failed", sidecar.status);
        } catch (cause) {
          console.error("Analysis audio upload failed", cause);
        }
      }
      // Without the GIF the take shows the camera figure, as takes did before previews.
      const preview = await settledPreview(previewGifRef.current);
      if (preview && preview.size <= MAX_PREVIEW_BYTES) {
        try {
          const stored = await putWithProgress(
            `/api/recordings/${id}/preview`,
            preview,
            "image/gif",
            (sent) => setSentPercent((shown) => Math.max(shown, savingPercent(totalBytes + sent, totalBytes + preview.size))),
          );
          if (!stored.ok) console.error("Preview upload failed", stored.status);
        } catch (cause) {
          console.error("Preview upload failed", cause);
        }
      }
      if (!mountedRef.current) return;
      navigatingRef.current = true;
      setSaved(true);
      router.push(`/journeys/${journeyId}/day/${dayNumber}/take/${id}`);
    } catch {
      failWith("upload_failed");
    }
  }

  // The teleprompter follows the voice, or moves at the scroll speed: by the clock in Time mode, and
  // while the person speaks when the voice cannot be followed word by word.
  function scrollTeleprompter(time: number) {
    const previousFrameAt = lastFrameAtRef.current;
    lastFrameAtRef.current = time;
    const element = prompterRef.current;
    if (phaseRef.current === "recording" && !pausedScrollRef.current && element) {
      const maxScroll = Math.max(0, element.scrollHeight - element.clientHeight);
      const elapsed = previousFrameAt === 0 ? 0 : Math.max(0, time - previousFrameAt);
      const currentOffset = Math.min(maxScroll, scrollOffsetRef.current);
      const increment = elapsed / 60_000 * scriptPerMinuteRef.current * maxScroll;
      let nextOffset = currentOffset;
      if (scrollModeRef.current === "time") {
        nextOffset = Math.min(maxScroll, currentOffset + increment);
      } else if (voiceFollow.fallbackRef.current || time - voiceFollow.lastResultAtRef.current > 2500) {
        if (voiceFollow.speakingRef.current) nextOffset = Math.min(maxScroll, nextOffset + increment);
      } else if (voiceFollow.recognitionActiveRef.current && voiceFollow.cursorRef.current > 0) {
        const token = tokenSpansRef.current[voiceFollow.cursorRef.current - 1];
        if (token) {
          const tokenOffset = token.getBoundingClientRect().top - element.getBoundingClientRect().top + element.scrollTop;
          // The text comes to rest on whole lines, as the artboards draw it, with the line being read
          // about a third of the way down.
          const lineHeight = Number.parseFloat(getComputedStyle(element).lineHeight) || 0;
          const restingOffset = lineHeight > 0
            ? (Math.round(tokenOffset / lineHeight) - Math.round(0.3 * element.clientHeight / lineHeight)) * lineHeight
            : tokenOffset - 0.3 * element.clientHeight;
          const voiceTarget = Math.min(maxScroll, Math.max(0, restingOffset));
          if (voiceTarget > nextOffset) nextOffset += (voiceTarget - nextOffset) * Math.min(1, elapsed / 250);
        }
      }
      scrollOffsetRef.current = Math.max(currentOffset, Math.min(maxScroll, nextOffset));
      element.scrollTop = scrollOffsetRef.current;
    }
    frameRef.current = requestAnimationFrame(scrollTeleprompter);
  }

  useEffect(() => {
    if (phase === "recording" && !pausedScroll) {
      scrollOffsetRef.current = prompterRef.current?.scrollTop ?? 0;
      lastFrameAtRef.current = 0;
      frameRef.current = requestAnimationFrame(scrollTeleprompter);
    } else if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      lastFrameAtRef.current = 0;
    }
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      lastFrameAtRef.current = 0;
    };
    // The loop reads the latest state through refs; it restarts when recording, pausing or the mode changes.
  }, [phase, pausedScroll, settings.scrollMode]);

  const change = (patch: Partial<TeleprompterSettings>) => setSettings((current) => ({ ...current, ...patch }));
  const controls = (fontSize: number, onFontStep: (direction: -1 | 1) => void): TeleprompterControls => ({
    scrollMode: settings.scrollMode,
    onScrollMode: (scrollMode) => change({ scrollMode }),
    wordsPerMinute: settings.wordsPerMinute,
    onSpeedStep: (direction) => setSettings((current) => ({ ...current, wordsPerMinute: stepSetting(current.wordsPerMinute, SCROLL_SPEED, direction) })),
    fontSize,
    onFontStep,
    mirrorText: settings.mirrorText,
    onToggleMirror: () => setSettings((current) => ({ ...current, mirrorText: !current.mirrorText })),
    pausedScroll,
    onTogglePause: () => setPausedScroll((paused) => !paused),
  });
  const phoneControls = controls(settings.phoneFontSize, (direction) =>
    setSettings((current) => ({ ...current, phoneFontSize: stepSetting(current.phoneFontSize, PHONE_TEXT_SIZE, direction) })));
  const deskControls = controls(settings.deskFontSize, (direction) =>
    setSettings((current) => ({ ...current, deskFontSize: stepSetting(current.deskFontSize, DESK_TEXT_SIZE, direction) })));

  if (device) {
    const board = { prepHref, takeLabel, problem: device, onRetry: () => setCameraAttempt((attempt) => attempt + 1) };
    if (wide === null) {
      return (
        <>
          <SessionStudioDeviceProblem {...board} layoutClass="only-phone" />
          <SessionDeskStudioDeviceProblem {...board} layoutClass="only-desk" />
        </>
      );
    }
    return wide ? <SessionDeskStudioDeviceProblem {...board} /> : <SessionStudioDeviceProblem {...board} />;
  }

  // A failed save and a full storage show their tile instead of the length; the storage tile names the
  // way out of the member's plan. Every other error reaches assistive technology only, as before.
  const problem = saveProblem(error, isPro);
  const alert = <SessionAlert code={problem ? null : error} pro={isPro} />;

  if ((phase === "review" || phase === "uploading") && blob) {
    const review: ReviewProps = {
      takeLabel,
      mediaUrl: blobUrlRef.current,
      video: kind === "video",
      durationMs: elapsedMsRef.current,
      targetSeconds: takeSeconds,
      saving: phase === "uploading",
      savingPercent: sentPercent,
      saved,
      problem: phase === "uploading" ? null : problem,
      takesHref,
      onSave: () => void upload(),
      onRetake: retake,
      alert,
    };
    return wide ? <SessionDeskReview {...review} /> : <SessionReview {...review} />;
  }

  const highlighting = phase === "recording" && settings.scrollMode === "voice" && voiceFollow.recognitionActive;
  const studio = (withRefs: boolean, layoutControls: TeleprompterControls): StudioProps => ({
    prepHref,
    takeLabel,
    elapsedSeconds,
    targetSeconds: takeSeconds,
    video: kind === "video",
    videoRef: withRefs ? attachVideo : undefined,
    prompterRef: withRefs ? prompterRef : undefined,
    prompter: renderPrompter(script, scriptTokens, highlighting ? voiceFollow.cursor : null, withRefs ? tokenRefs : null),
    stream: liveStream,
    onStop: stopRecording,
    recording: phase === "recording",
    stopping,
    countdown,
    alert,
    controls: layoutControls,
  });
  const phone = (withRefs: boolean, layoutClass?: string) => (
    <SessionStudio
      {...studio(withRefs, phoneControls)}
      layoutClass={layoutClass}
      settingsOpen={settingsOpen}
      onOpenSettings={() => setSettingsOpen(true)}
      onCloseSettings={() => setSettingsOpen(false)}
    />
  );

  // The server cannot see the window: it sends both layouts and CSS shows one; the browser keeps that one.
  if (wide === null) {
    return (
      <>
        {phone(false, "only-phone")}
        <SessionDeskStudio {...studio(false, deskControls)} layoutClass="only-desk" />
      </>
    );
  }
  return wide ? <SessionDeskStudio {...studio(true, deskControls)} /> : phone(true);
}

/**
 * The script inside the teleprompter. While the voice is followed, the part already said is dimmed
 * (`.said`) and the current word marked (`.now`), as the artboards draw them; otherwise the text is plain.
 */
function renderPrompter(
  script: string,
  tokens: ScriptToken[],
  cursor: number | null,
  refs: ((element: HTMLSpanElement | null) => void)[] | null,
): ReactNode {
  const word = (index: number, className?: string) => (
    <span key={`w${index}`} ref={refs?.[index]} className={className}>{tokens[index].text}</span>
  );
  const gapBefore = (index: number) => script.slice(index === 0 ? 0 : tokens[index - 1].end, tokens[index].start);
  const range = (from: number, to: number) => {
    const nodes: ReactNode[] = [];
    for (let index = from; index < to; index += 1) {
      if (index > from) nodes.push(gapBefore(index));
      nodes.push(word(index));
    }
    return nodes;
  };
  if (!tokens.length) return script;
  const tail = script.slice(tokens[tokens.length - 1].end);
  if (cursor === null) return <>{gapBefore(0)}{range(0, tokens.length)}{tail}</>;
  const now = Math.max(0, Math.min(cursor, tokens.length));
  const said = now > 0 ? <span className="said">{gapBefore(0)}{range(0, now)}</span> : gapBefore(0);
  if (now >= tokens.length) return <>{said}{tail}</>;
  return (
    <>
      {said}
      {now > 0 && gapBefore(now)}
      {word(now, "now")}
      {now + 1 < tokens.length && <>{gapBefore(now + 1)}{range(now + 1, tokens.length)}</>}
      {tail}
    </>
  );
}
