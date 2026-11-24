"use client";

import { useState } from "react";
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
};

export function RecordingPlayer({ recording, onDelete }: { recording: Recording; onDelete?: () => void }) {
  const locale = useLocale();
  const vi = locale === "vi";
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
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
  const mediaUrl = `/api/recordings/${recording.id}/media`;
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
        <button className="button button-secondary" disabled title={vi ? "AI Pro sắp ra mắt" : "AI Pro is coming soon"}>{vi ? "AI Pro · sắp ra mắt" : "AI Pro · coming soon"}</button>
        {onDelete && <button className="button button-quiet" disabled={busy} onClick={remove}>{vi ? "Xóa" : "Delete"}</button>}
      </div>
    </article>
  );
}
