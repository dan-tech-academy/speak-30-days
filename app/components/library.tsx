"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getLocale, type Locale } from "@/lib/i18n";
import { RecordingPlayer, type Recording } from "./recording-player";

type LibraryData = {
  recordings: Array<Recording & { day_title?: string; plan_id?: string; plan_status?: string }>;
};

export function Library() {
  const [locale, setLocale] = useState<Locale>("vi");
  const vi = locale === "vi";
  const [data, setData] = useState<LibraryData | null>(null);
  const [error, setError] = useState("");
  async function load() {
    const response = await fetch("/api/recordings");
    if (response.status === 401) { location.href = "/login"; return; }
    const result = await response.json() as LibraryData;
    setData({ recordings: result.recordings });
  }
  useEffect(() => { setLocale(getLocale()); void load().catch(() => setError("Could not load your recordings.")); }, []);
  if (error) return <main className="content"><p className="error">{error}</p></main>;
  if (!data) return <main className="content"><p className="muted">{vi ? "Đang tải thư viện…" : "Loading your library…"}</p></main>;
  const recordings = data.recordings ?? [];
  const comparisonPlanId = recordings.find((item) => item.plan_status === "active")?.plan_id ?? recordings[0]?.plan_id;
  const comparisonTakes = recordings.filter((item) => item.plan_id === comparisonPlanId);
  const dayOne = comparisonTakes.filter((item) => item.day_number === 1).at(-1);
  const latest = comparisonTakes[0];
  const dayTitle = (number: number, planId?: string) => recordings.find((item) => item.day_number === number && item.plan_id === planId)?.day_title ?? "";
  const days = [...new Set(recordings.map((item) => item.day_number))].sort((a, b) => b - a);
  return (
    <main className="content">
      <span className="eyebrow">{vi ? "BIBLIOTHÈQUE DE PROGRÈS" : "YOUR PRACTICE LIBRARY"}</span>
      <h1 className="section-title" style={{ margin: "10px 0" }}>{vi ? "Các bản ghi của bạn" : "Your recordings"}</h1>
      <p className="muted">{vi ? `${recordings.length} bản ghi đã lưu trong ${days.length} ngày.` : `${recordings.length} saved takes across ${days.length} days.`}</p>
      {dayOne && latest && dayOne.id !== latest.id && <section style={{ marginTop: 30 }}>
        <h2 style={{ fontSize: 19 }}>{vi ? "Ngày đầu tiên và hiện tại" : "Day 1 vs your latest take"}</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 15 }}>
          {[dayOne, latest].map((recording, index) => <div className="card" key={recording.id} style={{ padding: 18 }}>
            <p className="eyebrow">{index === 0 ? (vi ? "NGÀY 01" : "DAY 01") : `${vi ? "NGÀY" : "DAY"} ${String(recording.day_number).padStart(2, "0")}`}</p>
            <strong>{dayTitle(recording.day_number, recording.plan_id)}</strong>
            <div style={{ marginTop: 12 }}>
              {recording.kind === "video"
                ? <video controls playsInline preload="metadata" src={`/api/recordings/${recording.id}/media`} style={{ width: "100%", maxHeight: 300, borderRadius: 12, background: "#111" }} />
                : <audio controls preload="metadata" src={`/api/recordings/${recording.id}/media`} style={{ width: "100%" }} />}
            </div>
          </div>)}
        </div>
      </section>}
      {recordings.length === 0
        ? <div className="card" style={{ padding: 30, marginTop: 25, textAlign: "center" }}>
          <p>{vi ? "Bản ghi đầu tiên của bạn sẽ xuất hiện tại đây." : "Your first saved take will show up here."}</p>
          <Link className="button button-primary" href="/dashboard">{vi ? "Mở lộ trình" : "Open your plan"}</Link>
        </div>
        : days.map((dayNumber) => <section key={dayNumber} className="card" style={{ padding: "18px 24px", marginTop: 18 }}>
          <h2 style={{ fontSize: 17, margin: "0 0 8px" }}>{vi ? `Ngày ${String(dayNumber).padStart(2, "0")}` : `Day ${String(dayNumber).padStart(2, "0")}`} · {dayTitle(dayNumber, recordings.find((item) => item.day_number === dayNumber)?.plan_id)}</h2>
          {recordings.filter((recording) => recording.day_number === dayNumber).map((recording) => <RecordingPlayer key={recording.id} recording={recording} onDelete={() => void load()} />)}
        </section>)}
    </main>
  );
}
