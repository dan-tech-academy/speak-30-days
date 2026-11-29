"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { DashboardData, PlanDay } from "@/lib/practice-data";
import { getDayAvailability } from "@/lib/progress";
import { WEEK_THEMES, formatCountdown, languageName, msUntilLocalMidnight, type WeekTheme } from "@/lib/format";
import { useLocale, useT } from "./app-providers";
import { usePrefetchScript } from "./use-prefetch-script";
import {
  ArrowRightIcon, BellIcon, CameraIcon, CheckIcon, ChevronDownIcon, ClockIcon, FlameIcon, LockIcon, ScrollTextIcon, SparkleIcon, TrophyIcon,
} from "./icons";

const THEME_ORDER: WeekTheme[] = ["self", "story", "opinion", "persuade"];

function ProgressRing({ value, total }: { value: number; total: number }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const ratio = total ? Math.min(1, value / total) : 0;
  return (
    <svg className="progress-ring" viewBox="0 0 64 64" aria-hidden="true">
      <circle className="progress-ring-track" cx="32" cy="32" r={radius} />
      <circle
        className="progress-ring-value"
        cx="32"
        cy="32"
        r={radius}
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - ratio)}
      />
    </svg>
  );
}

function UnlockCountdown({ timezone }: { timezone: string }) {
  const locale = useLocale();
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setRemaining(msUntilLocalMidnight(timezone));
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, [timezone]);
  if (remaining === null) return null;
  return <>{locale === "vi" ? ` · còn ${formatCountdown(remaining, locale)}` : ` · in ${formatCountdown(remaining, locale)}`}</>;
}

function TodayCard({ data }: { data: DashboardData }) {
  const t = useT();
  const locale = useLocale();
  const { next_day: nextDay, upcoming_day: upcomingDay } = data;
  const finishedPlan = data.completed_count >= data.days.length && data.days.length > 0;
  const todayDay = data.days.find((day) => day.completed_local_date === data.today);
  usePrefetchScript(nextDay && !nextDay.has_script ? nextDay.day_number : null);
  usePrefetchScript(!nextDay && upcomingDay && !upcomingDay.has_script && data.completed_today ? upcomingDay.day_number : null);

  if (finishedPlan) {
    return (
      <section className="today-card is-finished" aria-labelledby="today-title">
        <div className="today-icon"><TrophyIcon size={26} /></div>
        <div className="today-body">
          <span className="eyebrow">{t("Hoàn thành thử thách", "Challenge complete")}</span>
          <h2 id="today-title">{t("Bạn đã nói trước camera 30 ngày.", "You spoke on camera for 30 days.")}</h2>
          <p className="muted">{t(
            "Xem lại Ngày 1 và Ngày 30 để thấy bạn đã tiến bộ thế nào, rồi bắt đầu một lộ trình mới với chủ đề khác.",
            "Compare day 1 with day 30 to see how far you've come, then start a new plan with fresh topics.",
          )}</p>
          <div className="row">
            <Link className="button button-primary" href="/progress">{t("So sánh Ngày 1 và Ngày 30", "Compare day 1 and day 30")}<ArrowRightIcon /></Link>
            <Link className="button button-secondary" href="/onboarding?new=1">{t("Bắt đầu lộ trình mới", "Start a new plan")}</Link>
          </div>
        </div>
      </section>
    );
  }

  if (nextDay) {
    const theme = WEEK_THEMES[nextDay.week_theme];
    return (
      <section className="today-card" aria-labelledby="today-title">
        <div className="today-body">
          <div className="today-meta">
            <span className="badge badge-brand">{t(`Hôm nay · Ngày ${nextDay.day_number}`, `Today · Day ${nextDay.day_number}`)}</span>
            <span className="badge">{t(`Tuần ${theme.week} · ${theme.vi}`, `Week ${theme.week} · ${theme.en}`)}</span>
          </div>
          <h2 id="today-title">{nextDay.title}</h2>
          <p className="today-goal"><strong>{t("Kỹ năng hôm nay:", "Today's skill:")}</strong> {nextDay.goal}</p>
          <ol className="today-steps">
            <li><ScrollTextIcon size={18} />{t("Đọc lướt kịch bản viết riêng cho bạn", "Skim the script written for you")}</li>
            <li><CameraIcon size={18} />{t("Ghi 90 giây với teleprompter theo giọng", "Record 90 seconds with the voice teleprompter")}</li>
            <li><SparkleIcon size={18} />{t("Nhận nhận xét AI về tốc độ, từ đệm, ngắt quãng", "Get AI feedback on pace, fillers and pauses")}</li>
          </ol>
          <div className="row today-actions">
            <Link className="button button-primary button-lg" href={`/day/${nextDay.day_number}`}>
              {t(`Bắt đầu Ngày ${nextDay.day_number}`, `Start day ${nextDay.day_number}`)}<ArrowRightIcon />
            </Link>
            <span className="today-hint"><ClockIcon />{t("Khoảng 5 phút · ghi hình 90 giây", "About 5 minutes · 90-second take")}</span>
          </div>
        </div>
      </section>
    );
  }

  if (data.completed_today) {
    return (
      <section className="today-card is-done" aria-labelledby="today-title">
        <div className="today-icon"><CheckIcon size={26} /></div>
        <div className="today-body">
          <span className="eyebrow">{t("Xong bài hôm nay", "Today's practice is done")}</span>
          <h2 id="today-title">{t("Tuyệt vời — hẹn bạn ngày mai.", "Nice work — see you tomorrow.")}</h2>
          {upcomingDay && (
            <p className="muted">
              {t(`Ngày ${upcomingDay.day_number} · “${upcomingDay.title}” mở khóa lúc 00:00`, `Day ${upcomingDay.day_number} · “${upcomingDay.title}” unlocks at midnight`)}
              <UnlockCountdown timezone={data.viewer.timezone} />
            </p>
          )}
          <div className="row">
            {todayDay && <Link className="button button-secondary" href={`/day/${todayDay.day_number}`}>{t("Xem lại bản ghi hôm nay", "Review today's take")}</Link>}
            <Link className="button button-quiet" href="/progress">{t("Xem tiến bộ", "See progress")}<ArrowRightIcon /></Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="today-card" aria-labelledby="today-title">
      <div className="today-body">
        <h2 id="today-title">{t("Lộ trình của bạn đang chờ.", "Your plan is waiting.")}</h2>
        <p className="muted">{t(
          `Lộ trình bắt đầu ngày ${data.plan.start_date} theo múi giờ ${data.viewer.timezone}.`,
          `Your plan starts on ${data.plan.start_date} in ${data.viewer.timezone}.`,
        )}</p>
        <p className="muted">{languageName(data.plan.language, locale)}</p>
      </div>
    </section>
  );
}

function DayCell({ day, status, isToday }: { day: PlanDay; status: ReturnType<typeof getDayAvailability>; isToday: boolean }) {
  const t = useT();
  const label = status === "completed" ? t("đã hoàn thành", "completed") : status === "locked" ? t("chưa mở", "locked") : t("sẵn sàng", "ready");
  const content = (
    <>
      <span className="day-cell-number">{String(day.day_number).padStart(2, "0")}</span>
      <span className="day-cell-status" aria-hidden="true">
        {status === "completed" ? <CheckIcon size={14} /> : status === "locked" ? <LockIcon size={13} /> : <ArrowRightIcon size={14} />}
      </span>
      <span className="day-cell-title">{day.title}</span>
      {isToday && <span className="day-cell-flag">{t("Hôm nay", "Today")}</span>}
      {!isToday && day.takes > 1 && <span className="day-cell-flag is-muted">{t(`${day.takes} lần ghi`, `${day.takes} takes`)}</span>}
    </>
  );
  const className = `day-cell is-${status}${isToday ? " is-today" : ""}`;
  const ariaLabel = `${t("Ngày", "Day")} ${day.day_number}: ${day.title} — ${label}`;
  if (status === "locked") return <div className={className} aria-label={ariaLabel} role="listitem">{content}</div>;
  return (
    <div role="listitem" className="day-cell-wrap">
      <Link className={className} href={`/day/${day.day_number}`} aria-label={ariaLabel}>{content}</Link>
    </div>
  );
}

export function Dashboard({ data }: { data: DashboardData }) {
  const t = useT();
  const locale = useLocale();
  const statusOf = (day: PlanDay) => getDayAvailability(day.day_number, data.plan.start_date, data.days, data.today);
  const focusDay = data.next_day?.day_number ?? data.upcoming_day?.day_number ?? data.days.find((day) => !day.completed_local_date)?.day_number ?? 30;
  const coaching = data.coaching;
  const storageRatio = data.viewer.storage_quota_bytes ? data.viewer.storage_used_bytes / data.viewer.storage_quota_bytes : 0;
  const nameParts = data.display_name?.split(/\s+/).filter(Boolean) ?? [];
  // Vietnamese names put the given name last; most other languages put it first.
  const greetingName = data.plan.language.toLowerCase().startsWith("vi") ? nameParts.at(-1) : nameParts[0];

  return (
    <main className="content dashboard">
      <header className="dash-head">
        <div>
          <span className="eyebrow">{t("Lộ trình 30 ngày", "30-day plan")} · {languageName(data.plan.language, locale)}</span>
          <h1 className="section-title">{greetingName ? t(`Chào ${greetingName}, sẵn sàng chưa?`, `Hi ${greetingName}, ready?`) : t("Sẵn sàng luyện nói chưa?", "Ready to practise?")}</h1>
        </div>
      </header>

      <div className="dash-grid">
        <TodayCard data={data} />
        <aside className="dash-stats" aria-label={t("Thống kê", "Stats")}>
          <div className="stat-tile">
            <span className="stat-icon is-flame"><FlameIcon size={20} /></span>
            <div><strong>{data.streak}</strong><span>{t("ngày liên tiếp", "day streak")}</span></div>
          </div>
          <div className="stat-tile">
            <span className="stat-ring"><ProgressRing value={data.completed_count} total={data.days.length || 30} /></span>
            <div><strong>{data.completed_count}/{data.days.length || 30}</strong><span>{t("ngày hoàn thành", "days completed")}</span></div>
          </div>
          <div className="stat-tile">
            <span className="stat-icon"><SparkleIcon size={19} /></span>
            {coaching.unlimited
              ? <div><strong>{t("Không giới hạn", "Unlimited")}</strong><span>{t("nhận xét AI · Pro", "AI coaching · Pro")}</span></div>
              : coaching.remaining > 0
                ? <div><strong>{t("1 lượt miễn phí", "1 free review")}</strong><span>{t("nhận xét AI cho bản ghi đầu tiên", "AI feedback on your first take")}</span></div>
                : <div><strong>{t("Đã dùng lượt AI", "Free review used")}</strong><Link className="stat-inline-link" href="/pricing">{t("Pro: nhận xét mọi bản ghi", "Pro: feedback on every take")}</Link></div>}
          </div>
          <Link className="stat-link" href="/account#reminders">
            <BellIcon size={16} />
            {data.viewer.reminder_enabled
              ? t(`Nhắc tập lúc ${String(data.viewer.reminder_hour).padStart(2, "0")}:00`, `Reminder at ${String(data.viewer.reminder_hour).padStart(2, "0")}:00`)
              : t("Bật email nhắc tập", "Turn on reminders")}
          </Link>
        </aside>
      </div>

      {!data.viewer.is_pro && storageRatio >= 0.8 && (
        <div className="upsell-strip" role="status">
          <span>{t(
            `Bạn đã dùng ${Math.round(storageRatio * 100)}% dung lượng miễn phí. Xóa bớt lần ghi cũ hoặc nâng cấp Pro để có 50 GB.`,
            `You've used ${Math.round(storageRatio * 100)}% of free storage. Delete old takes or upgrade to Pro for 50 GB.`,
          )}</span>
          <Link className="button button-sm button-primary" href="/pricing">{t("Xem Pro", "See Pro")}</Link>
        </div>
      )}

      <section className="weeks" aria-label={t("Các tuần trong lộ trình", "Plan weeks")}>
        {THEME_ORDER.map((theme) => {
          const days = data.days.filter((day) => day.week_theme === theme);
          if (!days.length) return null;
          const info = WEEK_THEMES[theme];
          const done = days.filter((day) => day.completed_local_date).length;
          const open = days.some((day) => day.day_number === focusDay);
          return (
            <details key={theme} className="week" open={open}>
              <summary>
                <span className="week-number">{info.week}</span>
                <span className="week-text">
                  <strong>{t(`Tuần ${info.week} · ${info.vi}`, `Week ${info.week} · ${info.en}`)}</strong>
                  <span>{t(info.viHint, info.enHint)}</span>
                </span>
                <span className="week-count">{done}/{days.length}</span>
                <ChevronDownIcon className="week-chevron" />
              </summary>
              <div className="day-grid" role="list">
                {days.map((day) => (
                  <DayCell key={day.day_number} day={day} status={statusOf(day)} isToday={day.day_number === data.next_day?.day_number} />
                ))}
              </div>
            </details>
          );
        })}
      </section>
    </main>
  );
}
