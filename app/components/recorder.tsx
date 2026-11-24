"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale } from "@/lib/i18n";
import { tokenizeScript } from "@/lib/script-align";
import { useConfirm } from "./confirm-dialog";
import { useVoiceFollow } from "./use-voice-follow";
import { VoiceWaveform } from "./voice-waveform";

type Phase = "preview" | "countdown" | "recording" | "review" | "uploading";
const TARGET_SECONDS = 90;
const MAX_RECORDING_SECONDS = 300;

export function Recorder() {
  const router = useRouter();
  const confirm = useConfirm();
  const locale = useLocale();
  const vi = locale === "vi";
  const videoRef = useRef<HTMLVideoElement>(null);
  const teleprompterRef = useRef<HTMLDivElement>(null);
  const tokenSpansRef = useRef<(HTMLSpanElement | null)[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const attachVideo = useCallback((element: HTMLVideoElement | null) => {
    videoRef.current = element;
    if (element && element.srcObject !== streamRef.current) element.srcObject = streamRef.current;
  }, []);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const analysisMediaRef = useRef<MediaRecorder | null>(null);
  const analysisChunksRef = useRef<BlobPart[]>([]);
  const analysisBlobRef = useRef<Blob | null>(null);
  const analysisDoneRef = useRef<Promise<void> | null>(null);
  const resolveAnalysisDoneRef = useRef<(() => void) | null>(null);
  const frameRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const secondTimerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const elapsedMsRef = useRef(0);
  const lastFrameAtRef = useRef(0);
  const scrollOffsetRef = useRef(0);
  const blobUrlRef = useRef("");
  const [day, setDay] = useState(1);
  const [kind, setKind] = useState<"audio" | "video">("video");
  const [streamReady, setStreamReady] = useState(false);
  const [script, setScript] = useState("");
  const [planLanguage, setPlanLanguage] = useState("vi");
  const [phase, setPhase] = useState<Phase>("preview");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [countdown, setCountdown] = useState(3);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);
  const [mirrorText, setMirrorText] = useState(false);
  const [scrollMode, setScrollMode] = useState<"voice" | "time">("voice");
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [pausedScroll, setPausedScroll] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [fontSize, setFontSize] = useState(21);
  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);
  const phaseRef = useRef<Phase>(phase);
  const navigatingRef = useRef(false);
  const pausedScrollRef = useRef(pausedScroll);
  const speedRef = useRef(speed);
  const scrollModeRef = useRef(scrollMode);
  const scriptTokens = useMemo(() => tokenizeScript(script, planLanguage), [script, planLanguage]);
  const scriptNorms = useMemo(() => scriptTokens.map((token) => token.norm), [scriptTokens]);
  const seedVoiceCursor = useCallback(() => {
    const teleprompter = teleprompterRef.current;
    if (!teleprompter) return 0;
    const index = tokenSpansRef.current.findIndex((span) => span !== null && span.offsetTop >= teleprompter.scrollTop);
    return index < 0 ? 0 : index;
  }, []);
  const voiceFollow = useVoiceFollow({
    active: phase === "recording" && scrollMode === "voice",
    audioContext: audioContextRef.current,
    language: planLanguage,
    seedCursor: seedVoiceCursor,
    scriptNorms,
    stream: liveStream,
  });

  useEffect(() => {
    phaseRef.current = phase;
    pausedScrollRef.current = pausedScroll;
    speedRef.current = speed;
    scrollModeRef.current = scrollMode;
  }, [phase, pausedScroll, scrollMode, speed]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(location.search);
    setDay(Number(params.get("day")) || 1);
    setKind(params.get("kind") === "audio" ? "audio" : "video");
    try {
      const saved = JSON.parse(localStorage.getItem("s30_teleprompter") || "{}");
      setSpeed(Math.min(2, Math.max(.5, Number(saved.speed) || 1)));
      setFontSize(Math.min(42, Math.max(15, Number(saved.fontSize) || 21)));
      setMirrorText(Boolean(saved.mirrorText));
      setScrollMode(saved.scrollMode === "time" ? "time" : "voice");
    } catch { /* keep defaults */ }
    setSettingsLoaded(true);
    fetch("/api/plan").then(async (response) => {
      if (cancelled) return;
      if (response.status === 401) { location.href = "/login"; return; }
      const result = await response.json() as {
        plan?: { language?: string } | null;
        days?: Array<{ day_number: number; script?: string }>;
      };
      if (cancelled) return;
      setPlanLanguage(typeof result.plan?.language === "string" ? result.plan.language : "vi");
      const dayNumber = Number(params.get("day")) || 1;
      const entry = result.days?.find((item: { day_number: number }) => item.day_number === dayNumber);
      if (!entry) { setError("day_not_found"); return; }
      if (entry.script) { setScript(entry.script); return; }
      const generated = await fetch(`/api/plan/days/${dayNumber}/script`, { method: "POST" });
      const output = await generated.json() as { error?: string; script?: string };
      if (cancelled) return;
      if (!generated.ok) throw new Error(output.error);
      if (output.script) setScript(output.script);
    }).catch((cause: Error) => {
      if (cancelled) return;
      setError(cause.message === "ai_unavailable" || cause.message === "ai_rate_limited"
        ? cause.message
        : "script_error");
    });
    return () => {
      cancelled = true;
      if (mediaRef.current) {
        mediaRef.current.onstop = null;
        if (mediaRef.current.state !== "inactive") mediaRef.current.stop();
      }
      if (analysisMediaRef.current?.state !== "inactive") analysisMediaRef.current?.stop();
      stopStream();
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      if (countdownTimerRef.current !== null) clearInterval(countdownTimerRef.current);
      if (secondTimerRef.current !== null) clearInterval(secondTimerRef.current);
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      const audioContext = audioContextRef.current;
      audioContextRef.current = null;
      if (audioContext && audioContext.state !== "closed") void audioContext.close().catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    if (!script || !navigator.mediaDevices?.getUserMedia) return;
    let disposed = false;
    navigator.mediaDevices.getUserMedia(kind === "video"
      ? { video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" }, audio: { echoCancellation: true, noiseSuppression: true } }
      : { audio: { echoCancellation: true, noiseSuppression: true } })
      .then((stream) => {
        if (disposed) { stream.getTracks().forEach((track) => track.stop()); return; }
        streamRef.current = stream;
        setStreamReady(true);
        setLiveStream(stream);
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch((cause: DOMException) => {
        if (disposed) return;
        setError(cause.name === "NotAllowedError"
          ? "camera_permission_denied"
          : cause.name === "NotFoundError"
            ? "camera_not_found"
            : "camera_unavailable");
      });
    return () => { disposed = true; };
  }, [script, kind]);

  useEffect(() => {
    if (!settingsLoaded) return;
    localStorage.setItem("s30_teleprompter", JSON.stringify({ speed, fontSize, mirrorText, scrollMode }));
  }, [settingsLoaded, speed, fontSize, mirrorText, scrollMode]);

  useEffect(() => {
    const preventExit = (event: BeforeUnloadEvent) => {
      if (!navigatingRef.current && (phase === "recording" || phase === "uploading")) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", preventExit);
    return () => window.removeEventListener("beforeunload", preventExit);
  }, [phase]);

  function stopStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setLiveStream(null);
  }

  function resetTeleprompter() {
    scrollOffsetRef.current = 0;
    voiceFollow.reset();
    if (teleprompterRef.current) teleprompterRef.current.scrollTop = 0;
  }

  function beginRecording() {
    if (!streamRef.current) return;
    try {
      if (!audioContextRef.current && typeof window.AudioContext === "function") {
        audioContextRef.current = new window.AudioContext();
      }
      if (audioContextRef.current) void audioContextRef.current.resume().catch(() => undefined);
    } catch {}
    resetTeleprompter();
    setCountdown(3);
    setPhase("countdown");
    countdownTimerRef.current = window.setInterval(() => {
      setCountdown((value) => {
        if (value <= 1) {
          if (countdownTimerRef.current !== null) clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
          const options: MediaRecorderOptions = {};
          const preferred = kind === "video"
            ? ["video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
            : ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"];
          const mimeType = preferred.find((type) => MediaRecorder.isTypeSupported(type));
          if (mimeType) options.mimeType = mimeType;
          if (kind === "video") options.videoBitsPerSecond = 1_500_000;
          options.audioBitsPerSecond = 64_000;
          try {
            const recorder = new MediaRecorder(streamRef.current!, options);
            mediaRef.current = recorder;
            chunksRef.current = [];
            recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data); };
            recorder.onstop = async () => {
              if (navigatingRef.current) return;
              if (analysisMediaRef.current?.state === "recording") analysisMediaRef.current.stop();
              if (analysisDoneRef.current) await analysisDoneRef.current;
              const recorded = new Blob(chunksRef.current, { type: recorder.mimeType || (kind === "video" ? "video/webm" : "audio/webm") });
              elapsedMsRef.current = Date.now() - startedAtRef.current;
              setElapsedSeconds(Math.floor(elapsedMsRef.current / 1000));
              if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
              blobUrlRef.current = URL.createObjectURL(recorded);
              setBlob(recorded);
              setPhase("review");
              if (elapsedMsRef.current < 10_000) {
                const shouldRetake = await confirm({
                  title: vi ? "Bản ghi dưới 10 giây" : "Recording under 10 seconds",
                  message: vi ? "Ghi lại để có bản đầy đủ hơn?" : "Retake for a fuller practice?",
                  confirmLabel: vi ? "Ghi lại" : "Retake",
                  cancelLabel: vi ? "Giữ bản này" : "Keep this take",
                });
                if (shouldRetake) retake();
              }
            };
            recorder.start(1000);
            analysisMediaRef.current = null;
            analysisBlobRef.current = null;
            analysisDoneRef.current = null;
            resolveAnalysisDoneRef.current = null;
            if (kind === "video" && streamRef.current!.getAudioTracks().length) {
              try {
                const audioMime = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"]
                  .find((type) => MediaRecorder.isTypeSupported(type));
                if (audioMime) {
                  const analysisRecorder = new MediaRecorder(
                    new MediaStream(streamRef.current!.getAudioTracks()),
                    { mimeType: audioMime, audioBitsPerSecond: 48_000 },
                  );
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
                }
              } catch {
                analysisMediaRef.current = null;
                analysisBlobRef.current = null;
                resolveAnalysisDoneRef.current = null;
                analysisDoneRef.current = Promise.resolve();
              }
            }
            startedAtRef.current = Date.now();
            elapsedMsRef.current = 0;
            lastFrameAtRef.current = 0;
            setElapsedSeconds(0);
            setPausedScroll(false);
            setPhase("recording");
            secondTimerRef.current = window.setInterval(() => {
              const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
              setElapsedSeconds(elapsed);
              if (elapsed >= MAX_RECORDING_SECONDS) stopRecording();
            }, 200);
          } catch {
            setError("recording_unsupported");
            setPhase("preview");
          }
          return 0;
        }
        return value - 1;
      });
    }, 1000);
  }

  function stopRecording() {
    if (secondTimerRef.current !== null) clearInterval(secondTimerRef.current);
    secondTimerRef.current = null;
    voiceFollow.stop();
    if (analysisMediaRef.current?.state === "recording") analysisMediaRef.current.stop();
    if (mediaRef.current?.state === "recording") mediaRef.current.stop();
  }

  function scrollTeleprompter(time: number) {
    const previousFrameAt = lastFrameAtRef.current;
    lastFrameAtRef.current = time;
    const element = teleprompterRef.current;
    if (phaseRef.current === "recording" && !pausedScrollRef.current && element) {
      const maxScroll = Math.max(0, element.scrollHeight - element.clientHeight);
      const elapsed = previousFrameAt === 0 ? 0 : Math.max(0, time - previousFrameAt);
      const currentOffset = Math.min(maxScroll, scrollOffsetRef.current);
      const increment = elapsed / (TARGET_SECONDS * 1000) * maxScroll * speedRef.current;
      let nextOffset = currentOffset;
      if (scrollModeRef.current === "time") {
        nextOffset = Math.min(maxScroll, currentOffset + increment);
      } else if (voiceFollow.fallbackRef.current || time - voiceFollow.lastResultAtRef.current > 2500) {
        if (voiceFollow.speakingRef.current) nextOffset = Math.min(maxScroll, nextOffset + increment);
      } else {
        if (voiceFollow.recognitionActiveRef.current && voiceFollow.cursorRef.current > 0) {
          const token = tokenSpansRef.current[voiceFollow.cursorRef.current - 1];
          if (token) {
            const tokenOffset = token.getBoundingClientRect().top
              - element.getBoundingClientRect().top + element.scrollTop;
            const voiceTarget = Math.min(maxScroll, Math.max(0, tokenOffset - 0.3 * element.clientHeight));
            if (voiceTarget > nextOffset) {
              nextOffset += (voiceTarget - nextOffset) * Math.min(1, elapsed / 250);
            }
          }
        }
      }
      scrollOffsetRef.current = Math.max(currentOffset, Math.min(maxScroll, nextOffset));
      element.scrollTop = scrollOffsetRef.current;
    }
    frameRef.current = requestAnimationFrame(scrollTeleprompter);
  }
  useEffect(() => {
    if (phase === "recording" && !pausedScroll) {
      scrollOffsetRef.current = teleprompterRef.current?.scrollTop ?? 0;
      lastFrameAtRef.current = 0;
      frameRef.current = requestAnimationFrame(scrollTeleprompter);
    } else if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      lastFrameAtRef.current = 0;
    }
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      lastFrameAtRef.current = 0;
    };
  }, [phase, pausedScroll, scrollMode, speed]);

  function retake() {
    resetTeleprompter();
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    blobUrlRef.current = "";
    analysisBlobRef.current = null;
    analysisChunksRef.current = [];
    analysisMediaRef.current = null;
    analysisDoneRef.current = null;
    setBlob(null); setElapsedSeconds(0); setPhase("preview");
  }

  function upload() {
    if (!blob) return;
    setPhase("uploading"); setProgress(0); setError("");
    void (async () => {
      const create = await fetch("/api/recordings", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ day_number: day, kind, mime_type: blob.type || (kind === "video" ? "video/webm" : "audio/webm"), size_bytes: blob.size }),
      });
      const created = await create.json() as { id?: string; error?: string };
      if (!create.ok) {
        setPhase("review");
        setError(created.error === "quota_exceeded" ? "quota_exceeded" : "recording_prepare_error");
        return;
      }
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", `/api/recordings/${created.id}/upload?duration_ms=${elapsedMsRef.current}`);
      xhr.setRequestHeader("Content-Type", blob.type || "application/octet-stream");
      xhr.upload.onprogress = (event) => { if (event.lengthComputable) setProgress(Math.round(event.loaded / event.total * 100)); };
      xhr.onerror = () => { setPhase("review"); setError("upload_failed"); };
      xhr.onload = async () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          if (kind === "video" && analysisBlobRef.current?.size) {
            try {
              const sidecar = await fetch(`/api/recordings/${created.id}/analysis-audio`, {
                method: "PUT",
                headers: { "content-type": analysisBlobRef.current.type || "audio/webm" },
                body: analysisBlobRef.current,
              });
              if (!sidecar.ok) console.error("Analysis audio upload failed", sidecar.status);
            } catch (cause) {
              console.error("Analysis audio upload failed", cause);
            }
          }
          navigatingRef.current = true;
          location.href = `/day/${day}?feedback=${created.id}`;
        }
        else {
          setPhase("review");
          const result = JSON.parse(xhr.responseText || "{}");
          setError(result.error === "quota_exceeded" ? "quota_exceeded" : "recording_save_error");
        }
      };
      xhr.send(blob);
    })().catch(() => { setPhase("review"); setError("upload_failed"); });
  }

  const source = blobUrlRef.current;
  const percent = Math.min(elapsedSeconds / TARGET_SECONDS, 1) * 100;
  const timeLabel = phase === "countdown"
    ? `0:0${countdown}`
    : `${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, "0")}`;
  const scriptNodes: ReactNode[] = [];
  let scriptOffset = 0;
  const highlighting = scrollMode === "voice" && voiceFollow.recognitionActive;
  scriptTokens.forEach((token, index) => {
    if (token.start > scriptOffset) scriptNodes.push(script.slice(scriptOffset, token.start));
    const tokenClass = highlighting
      ? index < voiceFollow.cursor ? "tp-spoken" : index === voiceFollow.cursor ? "tp-current" : undefined
      : undefined;
    scriptNodes.push(
      <span
        key={`script-token-${index}`}
        ref={(element) => { tokenSpansRef.current[index] = element; }}
        data-tp-token={index}
        className={tokenClass}
      >{token.text}</span>,
    );
    scriptOffset = token.end;
  });
  if (scriptOffset < script.length) scriptNodes.push(script.slice(scriptOffset));
  return (
    <main className="recorder-page">
      <div style={{ width: "min(1220px,94vw)", margin: "0 auto", paddingTop: 19, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Link
          href={`/day/${day}`}
          onClick={async (event) => {
            if (phase !== "countdown" && phase !== "recording" && phase !== "review" && phase !== "uploading") return;
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            const shouldLeave = await confirm({
              title: vi ? "Rời khỏi trang ghi?" : "Leave the recorder?",
              message: vi
                ? "Bạn sẽ mất bản ghi chưa lưu nếu rời trang. Tiếp tục?"
                : "You'll lose this unsaved recording if you leave. Continue?",
              confirmLabel: vi ? "Rời đi" : "Leave",
              cancelLabel: vi ? "Ở lại" : "Stay",
              tone: "danger",
            });
            if (shouldLeave) {
              navigatingRef.current = true;
              router.push(`/day/${day}`);
            }
          }}
          style={{ color: "#d9e9de", fontSize: 14 }}
        >← {vi ? `Ngày ${day}` : `Day ${day}`}</Link>
        <span style={{ color: "#b7c9bc", fontSize: 13 }}>{kind === "video" ? (vi ? "Ghi hình camera" : "Camera video") : (vi ? "Ghi âm" : "Audio recording")}</span>
      </div>
      {error && <p className="error" style={{ width: "min(1220px,94vw)", margin: "15px auto 0" }}>{error === "ai_unavailable"
        ? (vi ? "AI chưa được cấu hình." : "AI is not configured.")
        : error === "ai_rate_limited"
          ? (vi ? "Bạn đã đạt giới hạn 40 lượt AI hôm nay. Hãy thử lại ngày mai." : "You've reached today's 40 AI calls. Try again tomorrow.")
          : error === "day_not_found"
            ? (vi ? "Không tìm thấy ngày luyện tập." : "Practice day not found.")
            : error === "script_error"
              ? (vi ? "Không thể tạo kịch bản. Hãy thử lại." : "Couldn't generate the script. Please try again.")
              : error === "camera_permission_denied"
                ? (vi ? "Bạn chưa cấp quyền micro/camera. Hãy cho phép truy cập trong cài đặt trình duyệt." : "Microphone or camera permission was denied. Allow access in browser settings.")
                : error === "camera_not_found"
                  ? (vi ? "Không tìm thấy micro hoặc camera phù hợp trên thiết bị." : "No compatible microphone or camera was found.")
              : error === "camera_unavailable"
                ? (vi ? "Không thể mở micro/camera. Hãy kiểm tra thiết bị rồi tải lại." : "Couldn't access your microphone or camera. Check your device and reload.")
                    : error === "recording_unsupported"
                      ? (vi ? "Trình duyệt không hỗ trợ ghi hình trên thiết bị này." : "Recording is not supported by this browser.")
                      : error === "quota_exceeded"
                        ? (vi ? "Dung lượng lưu trữ đã hết. Hãy xóa bản ghi cũ để tiếp tục." : "Storage quota exceeded. Delete an older take to continue.")
                        : error === "recording_prepare_error"
                          ? (vi ? "Không thể chuẩn bị bản ghi để tải lên." : "Couldn't prepare this recording for upload.")
                          : error === "recording_save_error"
                            ? (vi ? "Không thể lưu bản ghi." : "Couldn't save the recording.")
                            : error === "upload_failed"
                              ? (vi ? "Tải lên thất bại. Hãy thử lại." : "Upload failed. Please try again.")
                              : error}</p>}
      <div className="recorder-layout">
        <section className="camera-stage">
          {phase === "review" && blob && (kind === "video"
            ? <video className="camera-preview" controls playsInline src={source} />
            : <div className="audio-stage" style={{ width: "100%", height: "100%" }}><audio controls src={source} /></div>)}
          {phase !== "review" && kind === "video" && <video ref={attachVideo} autoPlay muted playsInline className="camera-preview mirror" />}
          {phase !== "review" && kind === "audio" && <div className="audio-stage" style={{ width: "100%", height: "100%" }} />}
          {phase !== "review" && script && <>
            <div ref={teleprompterRef} data-testid="teleprompter" className={`teleprompter ${kind === "audio" ? "audio" : ""} ${mirrorText ? "mirror-text" : ""}`} style={{ fontSize }}>
              <p>{scriptNodes}</p>
            </div>
          </>}
          {phase === "countdown" && <div style={{ position: "absolute", zIndex: 3, fontSize: 100, fontWeight: 800, textShadow: "0 3px 20px #000" }}>{countdown}</div>}
          {liveStream && liveStream.getAudioTracks().length > 0 && (phase === "preview" || phase === "countdown" || phase === "recording") && <VoiceWaveform stream={liveStream} active={phase === "recording"} label={phase === "recording" ? (vi ? "Đang ghi giọng nói của bạn" : "Recording your voice") : (vi ? "Micro đang lắng nghe" : "Microphone is listening")} />}
          {phase === "recording" && <span style={{ position: "absolute", zIndex: 4, left: 18, bottom: 18, background: "#b63131", padding: "8px 12px", borderRadius: 99, fontSize: 12 }}>● REC</span>}
        </section>
        <aside className="recorder-controls">
          <span className="eyebrow" style={{ color: "#a2d3a8" }}>{vi ? "BÀI LUYỆN TẬP" : "PRACTICE SESSION"}</span>
          <h1 style={{ margin: "9px 0 20px", fontSize: 21 }}>{vi ? "Đọc tự nhiên, từng câu một." : "Speak naturally, one line at a time."}</h1>
          <div className="timer">{timeLabel}</div>
          {phase === "recording" && scrollMode === "voice" && <div className="teleprompter-status" aria-live="polite" data-testid="voice-follow-status">
            {voiceFollow.following === "voice"
              ? (vi ? "Theo giọng nói" : "Following your voice")
              : (vi ? "Theo âm lượng" : "Following your volume")}
          </div>}
          {phase === "recording" && elapsedSeconds >= MAX_RECORDING_SECONDS - 30 && <p className="recording-limit-note">{vi ? `Còn ${Math.max(0, MAX_RECORDING_SECONDS - elapsedSeconds)} giây (tối đa 5 phút)` : `${Math.max(0, MAX_RECORDING_SECONDS - elapsedSeconds)}s left (5 minutes max)`}</p>}
          <div className={`progress-track ${elapsedSeconds >= TARGET_SECONDS ? "over-target" : ""}`} style={{ margin: "8px 0 18px" }}><span style={{ width: `${percent}%` }} /></div>
          {phase === "preview" && <button className="button button-primary" style={{ width: "100%" }} disabled={!script || !streamReady} onClick={beginRecording}>{vi ? "Bắt đầu · đếm ngược 3 giây" : "Start · 3-second countdown"}</button>}
          {phase === "countdown" && <button className="button button-secondary" style={{ width: "100%" }} onClick={() => { if (countdownTimerRef.current) clearInterval(countdownTimerRef.current); setPhase("preview"); }}>{vi ? "Hủy" : "Cancel"}</button>}
          {phase === "recording" && <button className="button button-secondary" style={{ width: "100%" }} onClick={stopRecording}>{vi ? "Dừng ghi" : "Stop recording"}</button>}
          {phase === "review" && <div style={{ display: "grid", gap: 9 }}>
            <button className="button button-primary" onClick={upload}>{vi ? "Lưu bản ghi" : "Save recording"}　→</button>
            <button className="button button-secondary" onClick={retake}>{vi ? "Ghi lại" : "Retake"}</button>
          </div>}
          {phase === "uploading" && <div><p>{vi ? `Đang tải lên… ${progress}%` : `Uploading… ${progress}%`}</p><div className="progress-track"><span style={{ width: `${progress}%` }} /></div></div>}
          <div className="control-line scroll-mode-control">
            <span>{vi ? "Cuộn theo" : "Scroll by"}</span>
            <div className="scroll-mode-buttons">
              <button className="button button-secondary" aria-pressed={scrollMode === "voice"} onClick={() => setScrollMode("voice")}>{vi ? "Giọng nói" : "Voice"}</button>
              <button className="button button-secondary" aria-pressed={scrollMode === "time"} onClick={() => setScrollMode("time")}>{vi ? "Thời gian" : "Time"}</button>
            </div>
          </div>
          <div className="control-line"><span>{vi ? "Tốc độ cuộn" : "Scroll speed"}</span><div><button className="button button-secondary" onClick={() => setSpeed(Math.max(.5, speed - .25))}>−</button>　{speed.toFixed(2)}x　<button className="button button-secondary" onClick={() => setSpeed(Math.min(2, speed + .25))}>+</button></div></div>
          <div className="control-line"><span>{vi ? "Cỡ chữ" : "Text size"}</span><div><button className="button button-secondary" onClick={() => setFontSize(Math.max(15, fontSize - 2))}>−</button>　{fontSize}px　<button className="button button-secondary" onClick={() => setFontSize(Math.min(42, fontSize + 2))}>+</button></div></div>
          <div className="control-line"><span>{vi ? "Phản chiếu chữ" : "Mirror text"}</span><button className="button button-secondary" aria-pressed={mirrorText} onClick={() => setMirrorText(!mirrorText)}>{mirrorText ? (vi ? "Bật" : "On") : (vi ? "Tắt" : "Off")}</button></div>
          <div className="control-line"><span>{vi ? "Cuộn tự động" : "Auto-scroll"}</span><button className="button button-secondary" aria-pressed={!pausedScroll} onClick={() => setPausedScroll(!pausedScroll)}>{pausedScroll ? (vi ? "Tiếp tục" : "Resume") : (vi ? "Tạm dừng" : "Pause")}</button></div>
          <p className="recorder-message" style={{ marginTop: 18 }}>{scrollMode === "voice"
            ? vi
              ? "Kịch bản cuộn theo lời bạn đọc; ngừng nói thì chữ dừng. Nói xong thì bấm Dừng (tối đa 5 phút)."
              : "The script follows your voice and holds when you pause. Press Stop when you're done (5 minutes max)."
            : vi
              ? "Đặt mắt gần camera. Kịch bản cuộn theo nhịp 90 giây; nói xong thì bấm Dừng (tối đa 5 phút)."
              : "Keep your eyes near the lens. The script scrolls at a 90-second pace; press Stop when you're done (5 minutes max)."}</p>
        </aside>
      </div>
    </main>
  );
}
