"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useLocale } from "@/lib/i18n";
import { normalizeFiller } from "@/lib/fillers";
import { useConfirm } from "./confirm-dialog";

export type Recording = {
  id: string;
  day_number: number;
  kind: "audio" | "video";
  mime_type?: string;
  size_bytes?: number;
  duration_ms?: number | null;
  created_at?: number;
  cleaned?: { status: string; size_bytes: number } | null;
  media_available?: boolean;
  feedback?: { status: string; rate: number | null; rate_unit: "wpm" | "cpm" | null; filler_count: number | null; script_coverage: number | null } | null;
};

type CleanVersion = {
  id: string;
  status: string;
  options: { denoise: boolean; cut_silence: boolean; cut_fillers: boolean };
  size_bytes: number;
  duration_ms: number | null;
  error: string | null;
  stats: { removed_ms: number; cuts: { silence: number; filler: number } } | null;
  updated_at: number;
};

let isProForPage: { promise: Promise<boolean>; expiresAt: number } | null = null;

export function invalidateProStatus() {
  isProForPage = null;
}

function currentUserIsPro(): Promise<boolean> {
  if (!isProForPage || Date.now() >= isProForPage.expiresAt) {
    isProForPage = {
      promise: fetch("/api/me")
        .then((response) => response.json() as Promise<{ user?: { is_pro?: boolean } }>)
        .then((data) => data.user?.is_pro === true)
        .catch(() => false),
      expiresAt: Date.now() + 60_000,
    };
  }
  return isProForPage.promise;
}

function formatCoachingSlot(timestamp: number, vi: boolean): string {
  return new Intl.DateTimeFormat(vi ? "vi-VN" : "en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(timestamp));
}

type FeedbackData = {
  status: "processing" | "ready" | "failed" | null;
  metrics?: {
    rate: number; rate_unit: "wpm" | "cpm"; target_rate: number; filler_count: number;
    long_pauses: number; script_coverage: number; fillers: { text: string; start_ms: number }[];
  } | null;
  feedback?: { summary: string; strengths: string[]; improvements: { title: string; detail: string; drill: string }[]; next_focus: string } | null;
  transcript_text?: string | null;
  error?: string | null;
  regenerate_error?: string;
  next_slot_at?: number | null;
};

export function RecordingPlayer({ recording, onDelete, autoFeedback = false }: { recording: Recording; onDelete?: () => void; autoFeedback?: boolean }) {
  const locale = useLocale();
  const vi = locale === "vi";
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [cleaned, setCleaned] = useState<CleanVersion | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [cleanOptions, setCleanOptions] = useState({ denoise: true, cut_silence: true, cut_fillers: true });
  const [cleanError, setCleanError] = useState("");
  const [feedback, setFeedback] = useState<FeedbackData | null>(null);
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");
  const [canClean, setCanClean] = useState<boolean | null>(null);
  const autoFeedbackStarted = useRef(false);
  const optionsDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let active = true;
    void currentUserIsPro().then((isPro) => { if (active) setCanClean(isPro); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (recording.cleaned?.status) {
      void fetch(`/api/recordings/${recording.id}/clean`)
        .then((response) => response.json() as Promise<{ version?: CleanVersion | null }>)
        .then((data) => setCleaned(data.version ?? null))
        .catch(() => {});
    } else {
      setCleaned(null);
    }
  }, [recording.id, recording.cleaned?.status]);
  const submitFeedback = useCallback(async (regenerate = false) => {
    setFeedbackBusy(true);
    setFeedbackError("");
    try {
      const response = await fetch(`/api/recordings/${recording.id}/feedback${regenerate ? "?regenerate=1" : ""}`, { method: "POST" });
      const result = await response.json() as FeedbackData & { error?: string };
      if (!response.ok) {
        setFeedbackError(result.error || "feedback_request_failed");
        return;
      }
      setFeedback(result);
    } catch {
      setFeedbackError("feedback_request_failed");
    } finally {
      setFeedbackBusy(false);
    }
  }, [recording.id]);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch(`/api/recordings/${recording.id}/feedback`);
        const result = await response.json() as FeedbackData;
        if (!active || !response.ok) return;
        setFeedback(result);
        if (autoFeedback && result.status === null && !autoFeedbackStarted.current) {
          autoFeedbackStarted.current = true;
          await submitFeedback();
        }
      } catch {
        if (active) setFeedbackError("feedback_request_failed");
      }
    })();
    return () => { active = false; };
  }, [recording.id, autoFeedback, submitFeedback]);
  useEffect(() => {
    if (feedback?.status !== "processing") return;
    let active = true;
    const poll = async () => {
      const response = await fetch(`/api/recordings/${recording.id}/feedback`);
      if (active && response.ok) setFeedback(await response.json() as FeedbackData);
    };
    const timer = window.setInterval(() => void poll().catch(() => {}), 4000);
    return () => { active = false; window.clearInterval(timer); };
  }, [recording.id, feedback?.status]);
  useEffect(() => {
    if (cleaned?.status !== "queued" && cleaned?.status !== "processing") return;
    let active = true;
    const poll = async () => {
      const response = await fetch(`/api/recordings/${recording.id}/clean`);
      const data = await response.json() as { version?: CleanVersion | null };
      if (active && response.ok) setCleaned(data.version ?? null);
    };
    const timer = setInterval(() => void poll().catch(() => {}), 4000);
    return () => { active = false; clearInterval(timer); };
  }, [recording.id, cleaned?.status]);
  useEffect(() => {
    if (optionsOpen && !optionsDialog.current?.open) optionsDialog.current?.showModal();
    if (!optionsOpen && optionsDialog.current?.open) optionsDialog.current.close();
  }, [optionsOpen]);
  async function showUpgradePrompt() {
    const shouldUpgrade = await confirm({
      title: vi ? "Mở khóa tính năng Pro" : "Unlock Pro features",
      message: vi
        ? "Làm sạch bản ghi dành cho thành viên Pro. Nâng cấp để dùng tính năng này."
        : "Recording clean-up is available with Pro. Upgrade to use this feature.",
      confirmLabel: vi ? "Xem các gói Pro" : "View Pro plans",
      cancelLabel: vi ? "Để sau" : "Not now",
    });
    if (shouldUpgrade) window.location.assign("/pricing");
  }
  async function submitClean(options: CleanVersion["options"]) {
    setCleanError("");
    const response = await fetch(`/api/recordings/${recording.id}/clean`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(options),
    });
    const data = await response.json() as { version?: CleanVersion | null; error?: string };
    if (!response.ok) {
      if (data.error === "pro_required") {
        setOptionsOpen(false);
        setCanClean(false);
        await showUpgradePrompt();
        return;
      }
      setCleanError(data.error === "quota_exceeded" ? (vi ? "Dung lượng lưu trữ không đủ." : "Not enough storage space.")
        : data.error === "media_rate_limited" ? (vi ? "Bạn đã đạt giới hạn 20 lượt làm sạch hôm nay." : "You reached today's 20 clean-up limit.")
        : data.error === "media_unavailable" ? (vi ? "Tính năng làm sạch hiện chưa khả dụng." : "Clean-up is currently unavailable.")
        : (vi ? "Không thể bắt đầu làm sạch." : "Could not start clean-up."));
      setOptionsOpen(false);
      return;
    }
    setCleaned(data.version ?? null);
    setOptionsOpen(false);
  }
  async function startClean(event: FormEvent) {
    event.preventDefault();
    if (canClean !== true) {
      setOptionsOpen(false);
      await showUpgradePrompt();
      return;
    }
    await submitClean(cleanOptions);
  }
  async function remove() {
    const shouldDelete = await confirm({
      title: vi ? "Xóa bản ghi này?" : "Delete this recording?",
      message: vi
        ? "Bản ghi sẽ bị xóa vĩnh viễn và giải phóng dung lượng lưu trữ."
        : "The take is permanently deleted and its storage is freed.",
      confirmLabel: vi ? "Xóa" : "Delete",
      cancelLabel: vi ? "Hủy" : "Cancel",
      tone: "danger",
    });
    if (!shouldDelete) return;
    setBusy(true);
    await fetch(`/api/recordings/${recording.id}`, { method: "DELETE" });
    setBusy(false);
    onDelete?.();
  }
  const [cleanedView, setCleanedView] = useState(false);
  const mediaUrl = `/api/recordings/${recording.id}/media${cleaned?.status === "ready" && cleanedView ? "?version=cleaned" : ""}`;
  useEffect(() => {
    if (cleaned?.status !== "ready") setCleanedView(false);
  }, [cleaned?.status]);
  const duration = recording.duration_ms == null
    ? null
    : `${Math.floor(recording.duration_ms / 60_000)}:${String(Math.floor(recording.duration_ms / 1000) % 60).padStart(2, "0")}`;
  const cleanFailureMessage = cleaned?.error === "quota_exceeded"
    ? (vi ? "Dung lượng lưu trữ không đủ." : "Not enough storage space.")
    : cleaned?.error === "workflow_lost"
      ? (vi ? "Tác vụ làm sạch bị gián đoạn. Hãy thử lại." : "The clean-up job was interrupted. Please retry.")
      : (vi ? "Làm sạch thất bại. Bạn có thể thử lại." : "Clean-up failed. You can retry.");
  const feedbackErrorMessage = (error: string) => {
    if (error === "feedback_source_too_large") return vi
      ? "Bản video cũ này quá lớn để phân tích. Các bản ghi mới sẽ có nhận xét tự động."
      : "This older video is too large to analyze. New recordings will receive automatic feedback.";
    if (error === "no_speech") return vi ? "Không nhận diện đủ lời nói trong bản ghi." : "Not enough speech was recognized in this take.";
    if (error === "transcribe_failed") return vi ? "Không thể chép lời bản ghi. Hãy thử lại." : "Couldn't transcribe this take. Please retry.";
    if (error === "feedback_interrupted") return vi ? "Lượt phân tích trước đã bị gián đoạn." : "The previous analysis was interrupted.";
    if (error === "ai_rate_limited") return vi ? "Bạn đã đạt giới hạn AI hôm nay. Hãy thử lại ngày mai." : "You've reached today's AI limit. Try again tomorrow.";
    if (error === "ai_unavailable") return vi ? "AI chưa khả dụng. Hãy thử lại sau." : "AI is unavailable right now. Please try again later.";
    if (error === "feedback_in_progress") return vi ? "Nhận xét đang được tạo." : "Feedback is already being generated.";
    if (error === "coaching_limit") return vi
      ? "Bạn đã dùng hết 3 lượt nhận xét AI trong 7 ngày."
      : "You've used all 3 AI coaching sessions in the last 7 days.";
    return vi ? "Không thể tạo nhận xét. Hãy thử lại." : "Couldn't generate feedback. Please retry.";
  };
  const transcriptParts = (() => {
    const text = feedback?.transcript_text || "";
    const fillers = feedback?.metrics?.fillers.map((filler) => filler.text.trim()).filter(Boolean) ?? [];
    if (!text || !fillers.length) return [text];
    const escaped = [...new Set(fillers)].sort((a, b) => b.length - a.length).map((filler) => filler.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const split = new RegExp(`(?<![\\p{L}\\p{N}])(${escaped.join("|")})(?![\\p{L}\\p{N}])`, "giu");
    return text.split(split);
  })();
  const fillerNames = new Set(feedback?.metrics?.fillers.map((filler) => normalizeFiller(filler.text)) ?? []);
  return (
    <article className="recording-row">
      <div className="recording-row-media">
        {recording.kind === "video"
          ? <video className="recording-row-player" controls playsInline preload="metadata" src={mediaUrl} />
          : <audio className="recording-row-player" controls preload="metadata" src={mediaUrl} />}
        <div className="recording-row-meta">
          <strong>{vi ? (recording.kind === "video" ? "Bản ghi video" : "Bản ghi âm") : `${recording.kind === "video" ? "Video" : "Audio"} take`}</strong>
          {recording.created_at && <span className="muted">{new Date(recording.created_at).toLocaleString(vi ? "vi-VN" : "en-US")}</span>}
          {duration && <span className="muted">{vi ? `Thời lượng ${duration}` : `Duration ${duration}`}</span>}
        </div>
      </div>
      <div className="recording-row-actions">
        {cleaned?.status === "queued" || cleaned?.status === "processing"
          ? <span className="clean-status">{vi ? "Đang làm sạch…" : "Cleaning…"}</span>
            : recording.media_available !== false
            ? <button className="button button-secondary" disabled={canClean === null} onClick={() => {
              if (!canClean) {
                void showUpgradePrompt();
                return;
              }
              if (cleaned?.status === "failed") setCleanOptions(cleaned.options);
              setOptionsOpen(true);
            }}>{vi ? "Làm sạch audio/video" : "Clean up"}</button>
            : null}
        {cleaned?.status === "ready" && <button className="button button-quiet" onClick={async () => {
          const ok = await confirm({
            title: vi ? "Xóa bản đã làm sạch?" : "Delete cleaned copy?",
            confirmLabel: vi ? "Xóa" : "Delete",
            cancelLabel: vi ? "Hủy" : "Cancel",
            tone: "danger",
          });
          if (ok) {
            await fetch(`/api/recordings/${recording.id}/clean`, { method: "DELETE" });
            setCleaned(null);
            setCleanedView(false);
          }
        }}>{vi ? "Xóa bản đã làm sạch" : "Delete cleaned copy"}</button>}
        {onDelete && <button className="button button-quiet" disabled={busy} onClick={remove}>{vi ? "Xóa" : "Delete"}</button>}
      </div>
      {cleaned?.status === "failed" && (
        <div className="clean-error-row">
          <p className="clean-error">{cleanFailureMessage}</p>
        </div>
      )}
      {cleanError && <p className="clean-error">{cleanError}</p>}
      {cleaned?.status === "ready" && (
        <div className="cleaned-controls">
          <div className="cleaned-switch" role="group" aria-label={vi ? "Chọn bản ghi để phát" : "Choose recording version"}>
            <button className={!cleanedView ? "active" : ""} aria-pressed={!cleanedView} onClick={() => setCleanedView(false)}>
              {vi ? "Bản gốc" : "Original"}
            </button>
            <button className={cleanedView ? "active" : ""} aria-pressed={cleanedView} onClick={() => setCleanedView(true)}>
              {vi ? "Đã làm sạch" : "Cleaned"}
            </button>
          </div>
          <span className="muted">
            {vi
              ? `Đã cắt ${(cleaned.stats?.cuts.silence ?? 0) + (cleaned.stats?.cuts.filler ?? 0)} đoạn (${cleaned.stats?.cuts.silence ?? 0} khoảng lặng, ${cleaned.stats?.cuts.filler ?? 0} từ đệm) · ngắn hơn ${((cleaned.stats?.removed_ms ?? 0) / 1000).toFixed(1)} giây`
              : `Cut ${(cleaned.stats?.cuts.silence ?? 0) + (cleaned.stats?.cuts.filler ?? 0)} parts (${cleaned.stats?.cuts.silence ?? 0} pauses, ${cleaned.stats?.cuts.filler ?? 0} fillers) · ${((cleaned.stats?.removed_ms ?? 0) / 1000).toFixed(1)}s shorter`}
          </span>
        </div>
      )}
      <section className="recording-feedback">
        <h3>{vi ? "Nhận xét AI" : "AI feedback"}</h3>
        {(!feedback || feedback.status === null) && <button className="button button-secondary" disabled={feedbackBusy} onClick={() => void submitFeedback()}>
          {vi ? "Nhận xét bằng AI" : "Get AI feedback"}
        </button>}
        {feedback?.status === "processing" && <p className="feedback-processing"><span className="feedback-spinner" />{vi ? "AI đang nghe và nhận xét… (khoảng 30–60 giây)" : "AI is listening and reviewing… (about 30–60 seconds)"}</p>}
        {feedbackBusy && (!feedback || feedback.status !== "processing") && <p className="feedback-processing"><span className="feedback-spinner" />{vi ? "Đang tạo nhận xét…" : "Generating feedback…"}</p>}
        {feedbackError && <p className="clean-error">{feedbackErrorMessage(feedbackError)}</p>}
        {feedback?.error && feedback.error !== "coach_unavailable" && feedback.error !== "coaching_limit" && <p className="clean-error">{feedbackErrorMessage(feedback.error)}</p>}
        {feedback?.status === "failed" && <button className="button button-secondary" disabled={feedbackBusy} onClick={() => void submitFeedback()}>
          {vi ? "Thử lại" : "Retry"}
        </button>}
        {feedback?.status === "ready" && feedback.metrics && <>
          {feedback.regenerate_error && <p className="clean-error">
            {vi
              ? `Không thể tạo nhận xét mới; vẫn giữ kết quả trước. (${feedbackErrorMessage(feedback.regenerate_error)})`
              : `New feedback couldn't be generated; keeping the previous result. (${feedbackErrorMessage(feedback.regenerate_error)})`}
          </p>}
          <div className="feedback-metrics">
            <span>{vi ? `${feedback.metrics.rate} ${feedback.metrics.rate_unit === "cpm" ? "ký tự/phút" : "từ/phút"} · mục tiêu ${feedback.metrics.target_rate}` : `${feedback.metrics.rate} ${feedback.metrics.rate_unit} · target ${feedback.metrics.target_rate}`}</span>
            <span>{vi ? `Từ đệm: ${feedback.metrics.filler_count}` : `Fillers: ${feedback.metrics.filler_count}`}</span>
            <span>{vi ? `Ngắt quãng dài: ${feedback.metrics.long_pauses}` : `Long pauses: ${feedback.metrics.long_pauses}`}</span>
            <span>{vi ? `Bám kịch bản: ${Math.round(feedback.metrics.script_coverage * 100)}%` : `Script coverage: ${Math.round(feedback.metrics.script_coverage * 100)}%`}</span>
          </div>
          {feedback.feedback ? <>
            <p className="feedback-summary">{feedback.feedback.summary}</p>
            <ul className="feedback-strengths">{feedback.feedback.strengths.map((strength, index) => <li key={index}>{strength}</li>)}</ul>
            <div className="feedback-improvements">{feedback.feedback.improvements.map((item, index) => <article key={index}>
              <strong>{item.title}</strong><p>{item.detail}</p><p><b>{vi ? "Bài tập:" : "Drill:"}</b> {item.drill}</p>
            </article>)}</div>
            <p className="feedback-focus">{feedback.feedback.next_focus}</p>
          </> : <p className="muted">{vi ? "Chưa có nhận xét chi tiết" : "Detailed feedback isn't available yet."}</p>}
          {feedback.transcript_text && <details className="feedback-transcript"><summary>{vi ? "Bản chép lời" : "Transcript"}</summary><p>{transcriptParts.map((part, index) => fillerNames.has(normalizeFiller(part)) && part.trim()
            ? <mark key={index}>{part}</mark>
            : <span key={index}>{part}</span>)}</p></details>}
          {feedback.error === "coaching_limit" && <div className="coaching-upgrade-card">
            <div>
              <strong>{vi ? "Đã đạt giới hạn nhận xét miễn phí" : "Free coaching limit reached"}</strong>
              <p>{vi
                ? `Lượt miễn phí tiếp theo${feedback.next_slot_at ? ` vào ${formatCoachingSlot(feedback.next_slot_at, true)}` : ""}. Nâng cấp Pro để nhận xét không giới hạn.`
                : `Your next free session${feedback.next_slot_at ? ` is available ${formatCoachingSlot(feedback.next_slot_at, false)}` : ""}. Upgrade to Pro for unlimited coaching.`}</p>
            </div>
            <Link className="button button-primary" href="/pricing">{vi ? "Nâng cấp Pro" : "Upgrade to Pro"}</Link>
          </div>}
          <button className="button button-quiet feedback-regenerate" disabled={feedbackBusy} onClick={() => void submitFeedback(true)}>
            {vi ? (feedback.error === "coach_unavailable" ? "Thử nhận xét lại" : "Nhận xét lại") : "Regenerate feedback"}
          </button>
        </>}
      </section>
      <dialog
        ref={optionsDialog}
        className="clean-dialog"
        onCancel={(event) => { event.preventDefault(); setOptionsOpen(false); }}
        onClick={(event) => { if (event.target === optionsDialog.current) setOptionsOpen(false); }}
      >
        <form onSubmit={(event) => void startClean(event)}>
          <h2>{vi ? "Làm sạch bản ghi" : "Clean up recording"}</h2>
          <label><input type="checkbox" checked={cleanOptions.denoise} onChange={(event) => setCleanOptions({ ...cleanOptions, denoise: event.target.checked })} />{vi ? "Khử nhiễu và tăng cường âm thanh" : "Denoise and enhance audio"}</label>
          <label><input type="checkbox" checked={cleanOptions.cut_silence} onChange={(event) => setCleanOptions({ ...cleanOptions, cut_silence: event.target.checked })} />{vi ? "Cắt khoảng lặng dài" : "Cut long silences"}</label>
          <label><input type="checkbox" checked={cleanOptions.cut_fillers} onChange={(event) => setCleanOptions({ ...cleanOptions, cut_fillers: event.target.checked })} />{vi ? "Cắt từ đệm (ờ, à, ừm, umm)" : "Cut filler words (uh, um, hmm)"}</label>
          <p className="muted">{vi ? "Bản đã làm sạch là bản sao và sẽ dùng thêm dung lượng lưu trữ." : "The cleaned copy is separate and uses additional storage quota."}</p>
          <div className="clean-dialog-actions">
            <button className="button button-quiet" type="button" onClick={() => setOptionsOpen(false)}>{vi ? "Hủy" : "Cancel"}</button>
            <button className="button button-primary" type="submit">{vi ? "Bắt đầu" : "Start clean-up"}</button>
          </div>
        </form>
      </dialog>
    </article>
  );
}
