"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { dateInTimezone, getDayAvailability, type Completion } from "@/lib/progress";
import { useLocale } from "@/lib/i18n";
import { RecordingPlayer, type Recording } from "./recording-player";
import { CameraIcon, MicrophoneIcon, TimerIcon } from "./icons";

type Data = {
  plan: { id: string; language: string; start_date: string } | null;
  days: Array<{ day_number: number; week_theme: string; title: string; goal: string; completed_local_date: string | null }>;
  recordings: Recording[];
  user: { timezone: string };
};

export function DayView({ dayNumber }: { dayNumber: number }) {
  const locale = useLocale();
  const vi = locale === "vi";
  const [data, setData] = useState<Data | null>(null);
  const [mode, setMode] = useState<"audio" | "video">("video");
  const [script, setScript] = useState("");
  const [scriptVersion, setScriptVersion] = useState(0);
  const retryRegenerateRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [autoFeedbackId, setAutoFeedbackId] = useState<string | null>(null);

  async function load() {
    const response = await fetch("/api/plan");
    if (response.status === 401) { location.href = "/login"; return; }
    const result = await response.json() as Data;
    setData(result);
  }
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    const url = new URL(window.location.href);
    const id = url.searchParams.get("feedback");
    if (!id) return;
    setAutoFeedbackId(id);
    url.searchParams.delete("feedback");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  const day = data?.days.find((item) => item.day_number === dayNumber);
  const today = useMemo(() => data ? dateInTimezone(new Date(), data.user.timezone) : "", [data]);
  const status = data?.plan && day ? getDayAvailability(dayNumber, data.plan.start_date, data.days as Completion[], today) : "locked";
  const takes = data?.recordings.filter((recording) => recording.day_number === dayNumber) ?? [];

  useEffect(() => {
    if (!day || status === "locked" || !data?.plan) return;
    let cancelled = false;
    setBusy(true); setError("");
    const regenerate = retryRegenerateRef.current;
    retryRegenerateRef.current = false;
    fetch(`/api/plan/days/${dayNumber}/script${regenerate ? "?regenerate=1" : ""}`, { method: "POST" })
      .then(async (response) => {
        const result = await response.json() as { error?: string; script?: string };
        if (!response.ok) throw new Error(result.error || "script_error");
        if (!cancelled && result.script) setScript(result.script);
      })
      .catch((cause: Error) => {
        if (!cancelled) {
          retryRegenerateRef.current = regenerate;
          setError(
            cause.message === "ai_unavailable" || cause.message === "ai_rate_limited"
              ? cause.message
              : "script_error",
          );
        }
      })
      .finally(() => { if (!cancelled) setBusy(false); });
    return () => { cancelled = true; };
  }, [day?.day_number, status, data?.plan, dayNumber, scriptVersion]);

  if (!data || !day) return <main className="content"><p className="muted">{vi ? "Đang tải ngày luyện tập…" : "Loading your day…"}</p></main>;
  if (status === "locked") return <main className="content"><div className="card" style={{ padding: 28 }}>
    <h1>{vi ? `Ngày ${dayNumber} chưa mở khóa` : `Day ${dayNumber} is locked`}</h1>
    <p className="muted">{vi ? "Hoàn thành ngày trước đó rồi quay lại vào ngày tiếp theo." : "Complete the previous day and come back on the next calendar day."}</p>
    <Link className="button button-primary" href="/dashboard">{vi ? "Về lộ trình" : "Back to plan"}</Link>
  </div></main>;
  const activeScript = script;
  const dayRecordings = takes as Recording[];
  return (
    <main className="content" style={{ maxWidth: 920 }}>
      <div className="day-header">
        <div>
          <Link href="/dashboard" className="muted" style={{ fontSize: 13 }}>← {vi ? "Lộ trình" : "Plan"}</Link>
          <p className="eyebrow" style={{ margin: "20px 0 7px" }}>{vi ? `NGÀY ${String(dayNumber).padStart(2, "0")}` : `DAY ${String(dayNumber).padStart(2, "0")}`}</p>
          <h1 className="section-title">{day.title}</h1>
          <p className="muted" style={{ lineHeight: 1.6 }}>{day.goal}</p>
        </div>
        <span className="card" style={{ padding: "9px 13px", fontSize: 13, whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: 7 }}><TimerIcon />{vi ? "90 giây" : "90 sec"}</span>
      </div>
      <section className="card" style={{ padding: "clamp(18px,4vw,32px)", marginTop: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 14, alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>{vi ? "Kịch bản của bạn" : "Your script"}</h2>
          {activeScript && dayRecordings.length === 0 && <button className="button button-quiet" disabled={busy} onClick={async () => {
            retryRegenerateRef.current = false;
            setBusy(true); setError("");
            try {
              const response = await fetch(`/api/plan/days/${dayNumber}/script?regenerate=1`, { method: "POST" });
              const result = await response.json() as { error?: string; script?: string };
              if (response.ok && result.script) setScript(result.script);
              else {
                retryRegenerateRef.current = true;
                setError(result.error === "ai_rate_limited" || result.error === "ai_unavailable" ? result.error : "regenerate_error");
              }
            } catch {
              retryRegenerateRef.current = true;
              setError("regenerate_error");
            } finally {
              setBusy(false);
            }
          }}>{vi ? "Tạo lại" : "Regenerate"}</button>}
        </div>
        {busy && <p className="muted">{vi ? "Đang viết kịch bản cá nhân hóa…" : "Writing your personal script…"}</p>}
        {error && <div><p className="error">{error === "ai_unavailable"
          ? (vi ? "AI chưa được cấu hình. Hãy thử lại sau." : "AI is not configured yet. Try again later.")
          : error === "ai_rate_limited"
            ? (vi ? "Bạn đã đạt giới hạn 40 lượt AI hôm nay. Hãy thử lại ngày mai." : "You've reached today's 40 AI calls. Try again tomorrow.")
            : error === "regenerate_error"
              ? (vi ? "Không thể tạo lại kịch bản. Hãy thử lại." : "Couldn't regenerate the script. Please retry.")
              : (vi ? "Không thể tạo kịch bản. Hãy thử lại." : "Couldn't generate the script. Please retry.")}</p><button className="button button-secondary" onClick={() => { setError(""); setScriptVersion((version) => version + 1); }}>{vi ? "Thử lại" : "Retry"}</button></div>}
        {activeScript && <p className="script-panel">{activeScript}</p>}
        <p className="muted" style={{ fontSize: 13 }}>{vi ? "Kịch bản này được đọc nguyên văn — không cần ghi nhớ hay diễn giải." : "Read the script verbatim; no memorizing or improvising needed."}</p>
      </section>
      <section className="card" style={{ padding: 22, marginTop: 16 }}>
        <h2 style={{ margin: "0 0 14px", fontSize: 18 }}>{vi ? "Chọn cách luyện tập" : "Choose your practice mode"}</h2>
        <div style={{ display: "flex", gap: 10, marginBottom: 18 }}>
          <button className={`button ${mode === "audio" ? "button-primary" : "button-secondary"}`} style={{ display: "inline-flex", alignItems: "center", gap: 8 }} onClick={() => setMode("audio")}><MicrophoneIcon />{vi ? "Âm thanh" : "Audio"}</button>
          <button className={`button ${mode === "video" ? "button-primary" : "button-secondary"}`} style={{ display: "inline-flex", alignItems: "center", gap: 8 }} onClick={() => setMode("video")}><CameraIcon />{vi ? "Video" : "Camera video"}</button>
        </div>
        <Link className={`button button-primary ${!activeScript ? "disabled" : ""}`} href={activeScript ? `/record?day=${dayNumber}&kind=${mode}` : "#"} onClick={(event) => { if (!activeScript) event.preventDefault(); }}>
          {vi ? "Bắt đầu ghi hình" : "Start recording"}　→
        </Link>
      </section>
      <section className="card" style={{ padding: "22px 25px", marginTop: 20 }}>
        <h2 style={{ fontSize: 18, marginTop: 0 }}>{vi ? `Các lần luyện tập (${takes.length})` : `Your takes (${takes.length})`}</h2>
        {!takes.length && <p className="muted">{vi ? "Bản ghi đã lưu sẽ xuất hiện ở đây." : "Saved recordings will appear here."}</p>}
        {dayRecordings.map((recording) => <RecordingPlayer key={recording.id} recording={recording} autoFeedback={recording.id === autoFeedbackId} onDelete={() => void load()} />)}
      </section>
    </main>
  );
}
