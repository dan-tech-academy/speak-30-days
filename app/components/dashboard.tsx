"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { dateInTimezone, getCurrentStreak, getDayAvailability, type Completion } from "@/lib/progress";
import { useLocale } from "@/lib/i18n";
import { FlameIcon } from "./icons";

type PlanData = {
  plan: { id: string; language: string; start_date: string } | null;
  days: Array<{ day_number: number; week_theme: string; title: string; goal: string; completed_local_date: string | null; takes: number }>;
  user: {
    timezone: string;
    storage_used_bytes: number;
    storage_quota_bytes: number;
    reminder_enabled: boolean;
    reminder_hour: number;
    is_pro: boolean;
    pro_until: number | null;
    pro_source: "polar" | "sepay" | "polar+sepay" | null;
  };
};
const themes = {
  vi: { self: "Tuần 1 · Làm quen với chính mình", story: "Tuần 2 · Kể chuyện", opinion: "Tuần 3 · Chia sẻ quan điểm", persuade: "Tuần 4 · Thuyết phục & nhìn lại" },
  en: { self: "Week 1 · Your story", story: "Week 2 · Storytelling", opinion: "Week 3 · Your point of view", persuade: "Week 4 · Persuade & reflect" },
};

export function Dashboard() {
  const locale = useLocale();
  const vi = locale === "vi";
  const [data, setData] = useState<PlanData | null>(null);
  const [error, setError] = useState(false);
  const [reminderStatus, setReminderStatus] = useState("");
  const [reminderSaveError, setReminderSaveError] = useState(false);
  const [reminderSaving, setReminderSaving] = useState(false);
  useEffect(() => {
    fetch("/api/plan").then(async (response) => {
      if (response.status === 401) { location.href = "/login"; return; }
      const result = await response.json() as PlanData;
      setData(result);
      if (!result.plan) location.href = "/onboarding";
    }).catch(() => setError(true));
  }, []);
  const today = useMemo(() => data ? dateInTimezone(new Date(), data.user.timezone) : "", [data]);
  const completions: Completion[] = data?.days ?? [];
  const streak = data ? getCurrentStreak(completions, today) : 0;
  const completeCount = data?.days.filter((day) => Boolean(day.completed_local_date)).length ?? 0;
  const nextDay = data?.days.find((day) => getDayAvailability(day.day_number, data.plan!.start_date, completions, today) === "available");
  const used = data?.user.storage_used_bytes ?? 0;
  const quota = data?.user.storage_quota_bytes ?? 1_073_741_824;
  const quotaLabel = `${Math.round(quota / (1024 ** 3))} GB`;
  async function updateReminder(
    update: Partial<Pick<PlanData["user"], "reminder_enabled" | "reminder_hour">>,
  ) {
    setReminderSaving(true);
    setReminderSaveError(false);
    setReminderStatus(vi ? "Đang lưu…" : "Saving…");
    try {
      const response = await fetch("/api/preferences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(update),
      });
      if (!response.ok) throw new Error("preference_save_failed");
      setData((current) => current
        ? { ...current, user: { ...current.user, ...update } }
        : current);
      setReminderStatus(vi ? "Đã lưu" : "Saved");
    } catch {
      setReminderSaveError(true);
      setReminderStatus(vi ? "Không thể lưu. Vui lòng thử lại." : "Could not save. Please try again.");
    } finally {
      setReminderSaving(false);
    }
  }
  if (error) return <main className="content"><p className="error">{vi ? "Không thể tải lộ trình." : "Could not load your plan."}</p></main>;
  if (!data?.plan) return <main className="content"><p className="muted">{vi ? "Đang tải lộ trình…" : "Loading your plan…"}</p></main>;
  const themeOrder = ["self", "story", "opinion", "persuade"] as const;
  return (
    <main className="content">
      <div className="dashboard-top">
        <div>
          <span className="eyebrow">{vi ? "LỘ TRÌNH CỦA BẠN" : "YOUR PRACTICE PLAN"}</span>
          <h1 className="section-title" style={{ marginTop: 10 }}>{vi ? "Tiến bộ từng ngày." : "A little progress, daily."}</h1>
          <p className="muted">{vi ? `Ngôn ngữ luyện tập: ${data.plan.language} · Bắt đầu ${data.plan.start_date}` : `Practice language: ${data.plan.language} · Started ${data.plan.start_date}`}</p>
          <span className={`plan-badge${data.user.is_pro ? " is-pro" : ""}`}>{data.user.is_pro ? "Pro" : (vi ? "Gói miễn phí" : "Free plan")}</span>
        </div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <div className="card stat-card"><div className="stat-big" style={{ display: "flex", alignItems: "center", gap: 8 }}><FlameIcon size={24} />{streak}</div><div className="muted" style={{ fontSize: 12 }}>{vi ? "ngày streak" : "day streak"}</div></div>
          <div className="card stat-card"><div className="stat-big">{completeCount}/30</div><div className="muted" style={{ fontSize: 12 }}>{vi ? "ngày hoàn thành" : "days completed"}</div></div>
          <Link className="progress-dashboard-link" href="/progress">{vi ? "Xem tiến bộ →" : "See your progress →"}</Link>
        </div>
      </div>
      <div className="card" style={{ padding: 24, marginBottom: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12, gap: 12 }}>
          <strong>{vi ? "Dung lượng lưu trữ" : "Storage"}</strong>
          <span className="muted" style={{ fontSize: 13 }}>{(used / (1024 ** 2)).toFixed(1)} MB / {quotaLabel}</span>
        </div>
        <div className="storage-track"><div className="storage-fill" style={{ width: `${Math.min(100, used / quota * 100)}%` }} /></div>
      </div>
      <section className="card reminder-card">
        <h2>{vi ? "Nhắc tập qua email" : "Email reminders"}</h2>
        <div className="reminder-settings">
          <label className="reminder-toggle">
            <input
              type="checkbox"
              checked={data.user.reminder_enabled}
              disabled={reminderSaving}
              onChange={(event) => void updateReminder({ reminder_enabled: event.currentTarget.checked })}
            />
            <span className="reminder-switch" aria-hidden="true" />
            <span>{vi ? "Bật nhắc tập hằng ngày" : "Send daily practice reminders"}</span>
          </label>
          <label className="reminder-hour">
            <span>{vi ? `Giờ theo ${data.user.timezone}` : `Time in ${data.user.timezone}`}</span>
            <select
              value={String(data.user.reminder_hour)}
              disabled={reminderSaving}
              onChange={(event) => void updateReminder({ reminder_hour: Number(event.currentTarget.value) })}
            >
              {Array.from({ length: 24 }, (_, hour) => (
                <option key={hour} value={String(hour)}>{String(hour).padStart(2, "0")}:00</option>
              ))}
            </select>
          </label>
        </div>
        <p className={`reminder-status${reminderSaveError ? " is-error" : ""}`} role="status">{reminderStatus}</p>
      </section>
      <div className="card" style={{ padding: "24px clamp(15px,3vw,30px)" }}>
        {themeOrder.map((theme, index) => (
          <section key={theme}>
            <h2 className="group-title"><span className="brand-mark" style={{ width: 27, height: 27, fontSize: 11 }}>{index + 1}</span>{themes[vi ? "vi" : "en"][theme]}</h2>
            <div className="plan-grid">
              {data.days.filter((day) => day.week_theme === theme).map((day) => {
                const status = getDayAvailability(day.day_number, data.plan!.start_date, completions, today);
                const unlocked = status !== "locked";
                const statusLabel = status === "completed"
                  ? (vi ? "đã hoàn thành" : "completed")
                  : status === "locked"
                    ? (vi ? "đã khóa" : "locked")
                    : (vi ? "đã mở khóa" : "available");
                return <Link
                  key={day.day_number}
                  href={unlocked ? `/day/${day.day_number}` : "#"}
                  onClick={(event) => { if (!unlocked) event.preventDefault(); }}
                  className={`day-cell ${status}`}
                  aria-label={`${vi ? "Ngày" : "Day"} ${day.day_number}: ${day.title} — ${statusLabel}`}
                >
                  <span className="day-num">{String(day.day_number).padStart(2, "0")} {status === "completed" ? "✓" : status === "locked" ? "·" : "↗"}</span>
                  <span className="day-cell-title">{day.title}</span>
                </Link>;
              })}
            </div>
          </section>
        ))}
      </div>
      {nextDay && <div style={{ marginTop: 24, display: "flex", justifyContent: "center" }}>
        <Link className="button button-primary" href={`/day/${nextDay.day_number}`}>{vi ? "Tiếp tục hôm nay" : "Continue today's practice"}　→</Link>
      </div>}
    </main>
  );
}
