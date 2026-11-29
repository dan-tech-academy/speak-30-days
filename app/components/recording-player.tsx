"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { RecordingSummary } from "@/lib/practice-data";
import { formatClock, formatDateTime } from "@/lib/format";
import { useConfirm } from "./confirm-dialog";
import { useLocale, useT } from "./app-providers";
import { FeedbackPanel } from "./feedback-panel";
import { CameraIcon, DownloadIcon, MicrophoneIcon, SparkleIcon } from "./icons";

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

export function RecordingPlayer({
  recording,
  planLanguage,
  timezone,
  isPro,
  aiLocked,
  autoFeedback = false,
  lazyFeedback = false,
  title,
  onDeleted,
}: {
  recording: RecordingSummary;
  planLanguage: string;
  /** The user's time zone, so server and browser render the same timestamp. */
  timezone: string;
  isPro: boolean;
  aiLocked: boolean;
  autoFeedback?: boolean;
  lazyFeedback?: boolean;
  title?: string;
  onDeleted?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const confirm = useConfirm();
  const [deleting, setDeleting] = useState(false);
  const [cleaned, setCleaned] = useState<CleanVersion | null>(null);
  const [cleanedView, setCleanedView] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [cleanOptions, setCleanOptions] = useState({ denoise: true, cut_silence: true, cut_fillers: true });
  const [cleanError, setCleanError] = useState("");
  const optionsDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!recording.cleaned?.status) { setCleaned(null); return; }
    void fetch(`/api/recordings/${recording.id}/clean`)
      .then((response) => response.json() as Promise<{ version?: CleanVersion | null }>)
      .then((data) => setCleaned(data.version ?? null))
      .catch(() => undefined);
  }, [recording.id, recording.cleaned?.status]);

  useEffect(() => {
    if (cleaned?.status !== "queued" && cleaned?.status !== "processing") return;
    let active = true;
    const timer = window.setInterval(() => {
      void fetch(`/api/recordings/${recording.id}/clean`)
        .then(async (response) => {
          const data = await response.json() as { version?: CleanVersion | null };
          if (active && response.ok) setCleaned(data.version ?? null);
        })
        .catch(() => undefined);
    }, 4000);
    return () => { active = false; window.clearInterval(timer); };
  }, [recording.id, cleaned?.status]);

  useEffect(() => {
    if (optionsOpen && !optionsDialog.current?.open) optionsDialog.current?.showModal();
    if (!optionsOpen && optionsDialog.current?.open) optionsDialog.current.close();
  }, [optionsOpen]);

  useEffect(() => {
    if (cleaned?.status !== "ready") setCleanedView(false);
  }, [cleaned?.status]);

  async function showUpgradePrompt() {
    const shouldUpgrade = await confirm({
      title: t("Làm sạch bản ghi là tính năng Pro", "Clean-up is a Pro feature"),
      message: t(
        "Pro tự cắt khoảng lặng dài, từ đệm và khử nhiễu để bạn có bản video gọn gàng hơn.",
        "Pro trims long silences and filler words and reduces noise for a tidier take.",
      ),
      confirmLabel: t("Xem gói Pro", "See Pro"),
      cancelLabel: t("Để sau", "Not now"),
    });
    if (shouldUpgrade) window.location.assign("/pricing");
  }

  async function submitClean(event: FormEvent) {
    event.preventDefault();
    setCleanError("");
    const response = await fetch(`/api/recordings/${recording.id}/clean`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(cleanOptions),
    });
    const data = await response.json() as { version?: CleanVersion | null; error?: string };
    setOptionsOpen(false);
    if (!response.ok) {
      if (data.error === "pro_required") { await showUpgradePrompt(); return; }
      setCleanError(data.error === "quota_exceeded" ? t("Dung lượng lưu trữ không đủ.", "Not enough storage space.")
        : data.error === "media_rate_limited" ? t("Bạn đã đạt giới hạn 20 lượt làm sạch hôm nay.", "You reached today's 20 clean-up limit.")
        : data.error === "media_unavailable" ? t("Tính năng làm sạch hiện chưa khả dụng.", "Clean-up is currently unavailable.")
        : t("Không thể bắt đầu làm sạch.", "Could not start clean-up."));
      return;
    }
    setCleaned(data.version ?? null);
  }

  async function remove() {
    const shouldDelete = await confirm({
      title: t("Xóa bản ghi này?", "Delete this take?"),
      message: t(
        "Bản ghi và nhận xét AI sẽ bị xóa vĩnh viễn để giải phóng dung lượng. Ngày luyện tập vẫn được tính là đã hoàn thành.",
        "The take and its AI feedback are deleted permanently to free storage. The practice day stays completed.",
      ),
      confirmLabel: t("Xóa", "Delete"),
      cancelLabel: t("Hủy", "Cancel"),
      tone: "danger",
    });
    if (!shouldDelete) return;
    setDeleting(true);
    try {
      await fetch(`/api/recordings/${recording.id}`, { method: "DELETE" });
      onDeleted?.();
    } finally {
      setDeleting(false);
    }
  }

  async function removeCleaned() {
    const ok = await confirm({
      title: t("Xóa bản đã làm sạch?", "Delete cleaned copy?"),
      confirmLabel: t("Xóa", "Delete"),
      cancelLabel: t("Hủy", "Cancel"),
      tone: "danger",
    });
    if (!ok) return;
    await fetch(`/api/recordings/${recording.id}/clean`, { method: "DELETE" });
    setCleaned(null);
  }

  const showCleaned = cleaned?.status === "ready" && cleanedView;
  const mediaUrl = `/api/recordings/${recording.id}/media${showCleaned ? "?version=cleaned" : ""}`;
  const downloadUrl = `/api/recordings/${recording.id}/media?download=1${showCleaned ? "&version=cleaned" : ""}`;
  const cleaning = cleaned?.status === "queued" || cleaned?.status === "processing";
  const cuts = (cleaned?.stats?.cuts.silence ?? 0) + (cleaned?.stats?.cuts.filler ?? 0);

  return (
    <article className="take">
      <div className="take-media">
        {recording.kind === "video"
          ? <video className="take-player" controls playsInline preload={lazyFeedback ? "none" : "metadata"} src={mediaUrl} />
          : <audio className="take-player is-audio" controls preload={lazyFeedback ? "none" : "metadata"} src={mediaUrl} />}
      </div>
      <div className="take-body">
        <div className="take-meta">
          <span className="take-kind">{recording.kind === "video" ? <CameraIcon size={16} /> : <MicrophoneIcon size={16} />}{title ?? (recording.kind === "video" ? t("Bản ghi video", "Video take") : t("Bản ghi âm", "Audio take"))}</span>
          <span className="muted" suppressHydrationWarning>{formatDateTime(recording.created_at, locale, { timeZone: timezone })}</span>
          {recording.duration_ms != null && <span className="muted">{formatClock(recording.duration_ms)}</span>}
        </div>
        <div className="take-actions">
          {cleaning
            ? <span className="take-status"><span className="spinner" />{t("Đang làm sạch…", "Cleaning…")}</span>
            : recording.media_available && (
              <button type="button" className="button button-sm button-secondary" onClick={() => {
                if (!isPro) { void showUpgradePrompt(); return; }
                if (cleaned?.status === "failed") setCleanOptions(cleaned.options);
                setOptionsOpen(true);
              }}><SparkleIcon size={15} />{t("Làm sạch", "Clean up")}{!isPro && <span className="badge badge-brand">Pro</span>}</button>
            )}
          <a className="button button-sm button-quiet" href={downloadUrl} download><DownloadIcon />{t("Tải xuống", "Download")}</a>
          {onDeleted && <button type="button" className="button button-sm button-quiet take-delete" disabled={deleting} onClick={() => void remove()}>{t("Xóa", "Delete")}</button>}
        </div>
        {cleaned?.status === "failed" && <p className="error">{cleaned.error === "quota_exceeded"
          ? t("Dung lượng lưu trữ không đủ để làm sạch.", "Not enough storage to clean up.")
          : cleaned.error === "workflow_lost"
            ? t("Tác vụ làm sạch bị gián đoạn. Hãy thử lại.", "The clean-up job was interrupted. Please retry.")
            : t("Làm sạch thất bại. Bạn có thể thử lại.", "Clean-up failed. You can retry.")}</p>}
        {cleanError && <p className="error">{cleanError}</p>}
        {cleaned?.status === "ready" && (
          <div className="take-cleaned">
            <div className="segmented" role="group" aria-label={t("Chọn phiên bản", "Choose version")}>
              <button type="button" aria-pressed={!cleanedView} onClick={() => setCleanedView(false)}>{t("Bản gốc", "Original")}</button>
              <button type="button" aria-pressed={cleanedView} onClick={() => setCleanedView(true)}>{t("Đã làm sạch", "Cleaned")}</button>
            </div>
            <span className="muted">{t(
              `Đã cắt ${cuts} đoạn · ngắn hơn ${((cleaned.stats?.removed_ms ?? 0) / 1000).toFixed(1)} giây`,
              `Cut ${cuts} parts · ${((cleaned.stats?.removed_ms ?? 0) / 1000).toFixed(1)}s shorter`,
            )}</span>
            <button type="button" className="button button-sm button-quiet" onClick={() => void removeCleaned()}>{t("Xóa bản làm sạch", "Delete cleaned copy")}</button>
          </div>
        )}
        <FeedbackPanel
          recordingId={recording.id}
          planLanguage={planLanguage}
          isPro={isPro}
          aiLocked={aiLocked}
          autoStart={autoFeedback}
          lazy={lazyFeedback}
          summary={recording.feedback}
        />
      </div>
      <dialog
        ref={optionsDialog}
        className="confirm-dialog"
        onCancel={(event) => { event.preventDefault(); setOptionsOpen(false); }}
        onClick={(event) => { if (event.target === optionsDialog.current) setOptionsOpen(false); }}
      >
        <form className="confirm-dialog-panel clean-form" onSubmit={(event) => void submitClean(event)}>
          <h2 className="confirm-dialog-title">{t("Làm sạch bản ghi", "Clean up recording")}</h2>
          <label><input type="checkbox" checked={cleanOptions.denoise} onChange={(event) => setCleanOptions({ ...cleanOptions, denoise: event.target.checked })} />{t("Khử nhiễu và tăng cường âm thanh", "Denoise and enhance audio")}</label>
          <label><input type="checkbox" checked={cleanOptions.cut_silence} onChange={(event) => setCleanOptions({ ...cleanOptions, cut_silence: event.target.checked })} />{t("Cắt khoảng lặng dài", "Cut long silences")}</label>
          <label><input type="checkbox" checked={cleanOptions.cut_fillers} onChange={(event) => setCleanOptions({ ...cleanOptions, cut_fillers: event.target.checked })} />{t("Cắt từ đệm (ờ, à, ừm…)", "Cut filler words (uh, um…)")}</label>
          <p className="hint">{t("Bản làm sạch là một bản sao riêng và dùng thêm dung lượng.", "The cleaned copy is separate and uses extra storage.")}</p>
          <div className="confirm-dialog-actions">
            <button className="button button-secondary" type="button" onClick={() => setOptionsOpen(false)}>{t("Hủy", "Cancel")}</button>
            <button className="button button-primary" type="submit" disabled={!cleanOptions.denoise && !cleanOptions.cut_silence && !cleanOptions.cut_fillers}>{t("Bắt đầu", "Start")}</button>
          </div>
        </form>
      </dialog>
    </article>
  );
}
