"use client";

import { useState } from "react";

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
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!confirm("Delete this recording?")) return;
    setBusy(true);
    await fetch(`/api/recordings/${recording.id}`, { method: "DELETE" });
    setBusy(false);
    onDelete?.();
  }
  const mediaUrl = `/api/recordings/${recording.id}/media`;
  return (
    <article className="recording-row">
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 10 }}>
          <strong>{recording.kind === "video" ? "Video" : "Audio"} take</strong>
          {recording.created_at && <span className="muted" style={{ fontSize: 12 }}>{new Date(recording.created_at).toLocaleString()}</span>}
        </div>
        {recording.kind === "video"
          ? <video controls playsInline preload="metadata" src={mediaUrl} style={{ width: "min(100%,520px)", maxHeight: 340, borderRadius: 12, background: "#111" }} />
          : <audio controls preload="metadata" src={mediaUrl} style={{ width: "min(100%,520px)" }} />}
      </div>
      <div style={{ display: "grid", gap: 8, justifyItems: "end" }}>
        <button className="button button-secondary" disabled title="AI Pro is coming soon">Pro · coming soon</button>
        {onDelete && <button className="button button-quiet" disabled={busy} onClick={remove}>Delete</button>}
      </div>
    </article>
  );
}
