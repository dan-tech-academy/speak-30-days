"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocale } from "@/lib/i18n";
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

export function RecordingPlayer({ recording, onDelete }: { recording: Recording; onDelete?: () => void }) {
  const locale = useLocale();
  const vi = locale === "vi";
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [cleaned, setCleaned] = useState<CleanVersion | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [cleanOptions, setCleanOptions] = useState({ denoise: true, cut_silence: true, cut_fillers: true });
  const [cleanError, setCleanError] = useState("");
  const optionsDialog = useRef<HTMLDialogElement>(null);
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
  async function startClean(event: FormEvent) {
    event.preventDefault();
    setCleanError("");
    const response = await fetch(`/api/recordings/${recording.id}/clean`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(cleanOptions),
    });
    const data = await response.json() as { version?: CleanVersion | null; error?: string };
    if (!response.ok) {
      setCleanError(data.error === "quota_exceeded" ? (vi ? "Dung lượng lưu trữ không đủ." : "Not enough storage space.")
        : data.error === "media_rate_limited" ? (vi ? "Bạn đã đạt giới hạn 20 lượt làm sạch hôm nay." : "You reached today's 20 clean-up limit.")
        : (vi ? "Không thể bắt đầu làm sạch." : "Could not start clean-up."));
      return;
    }
    setCleaned(data.version ?? null);
    setOptionsOpen(false);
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
          : <button className="button button-secondary" onClick={() => setOptionsOpen(true)}>{vi ? "Làm sạch audio/video" : "Clean up"}</button>}
        {onDelete && <button className="button button-quiet" disabled={busy} onClick={remove}>{vi ? "Xóa" : "Delete"}</button>}
      </div>
      {cleaned?.status === "failed" && (
        <p className="clean-error">{cleaned.error === "quota_exceeded"
          ? (vi ? "Dung lượng lưu trữ không đủ." : "Not enough storage space.")
          : (vi ? "Làm sạch thất bại. Bạn có thể thử lại." : "Clean-up failed. You can retry.")}</p>
      )}
      {cleaned?.status === "ready" && (
        <div className="cleaned-controls">
          <button className="button button-quiet" onClick={() => setCleanedView(!cleanedView)}>
            {cleanedView ? (vi ? "Phát bản gốc" : "Play original") : (vi ? "Phát bản đã làm sạch" : "Play cleaned")}
          </button>
          <span className="muted">
            {vi ? `Đã rút ngắn ${Math.round((cleaned.stats?.removed_ms ?? 0) / 1000)} giây · im lặng ${cleaned.stats?.cuts.silence ?? 0} · từ đệm ${cleaned.stats?.cuts.filler ?? 0}`
              : `Removed ${Math.round((cleaned.stats?.removed_ms ?? 0) / 1000)}s · silence ${cleaned.stats?.cuts.silence ?? 0} · fillers ${cleaned.stats?.cuts.filler ?? 0}`}
          </span>
          <button className="button button-quiet" onClick={async () => {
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
          }}>{vi ? "Xóa bản đã làm sạch" : "Delete cleaned copy"}</button>
        </div>
      )}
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
          {cleanError && <p className="clean-error">{cleanError}</p>}
          <div className="clean-dialog-actions">
            <button className="button button-quiet" type="button" onClick={() => setOptionsOpen(false)}>{vi ? "Hủy" : "Cancel"}</button>
            <button className="button button-primary" type="submit">{vi ? "Bắt đầu" : "Start clean-up"}</button>
          </div>
        </form>
      </dialog>
    </article>
  );
}
