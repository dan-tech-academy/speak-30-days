"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DayData } from "@/lib/practice-data";
import { WEEK_THEMES, formatCountdown, msUntilLocalMidnight } from "@/lib/format";
import { scriptStats } from "@/lib/speaking-rate";
import { aiLockedFor } from "@/lib/billing/ai-access";
import { useConfirm } from "./confirm-dialog";
import { useLocale, useT } from "./app-providers";
import { RecordingPlayer } from "./recording-player";
import { usePrefetchScript } from "./use-prefetch-script";
import { ArrowLeftIcon, ArrowRightIcon, CameraIcon, ClockIcon, LockIcon, MicrophoneIcon, RefreshIcon, ScrollTextIcon, SparkleIcon } from "./icons";

type Mode = "video" | "audio";
const MODE_KEY = "s30_mode";

function scriptErrorMessage(code: string, t: (vi: string, en: string) => string) {
  if (code === "ai_unavailable") return t("AI đang tạm thời không khả dụng. Hãy thử lại sau ít phút.", "AI is temporarily unavailable. Try again in a few minutes.");
  if (code === "ai_rate_limited") return t("Bạn đã dùng hết lượt AI hôm nay. Hãy quay lại vào ngày mai.", "You've used today's AI allowance. Come back tomorrow.");
  if (code === "has_recordings") return t("Không thể viết lại kịch bản khi ngày này đã có bản ghi.", "The script can't be rewritten once the day has takes.");
  return t("Không thể viết kịch bản lúc này. Hãy thử lại.", "Couldn't write the script right now. Please retry.");
}

function LockedDay({ data }: { data: DayData }) {
  const t = useT();
  const locale = useLocale();
  const previous = data.day.day_number - 1;
  const unlocksTonight = Boolean(data.previous_completed_local_date && data.previous_completed_local_date === data.today);
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    if (!unlocksTonight) return;
    const update = () => setRemaining(msUntilLocalMidnight(data.viewer.timezone));
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, [data.viewer.timezone, unlocksTonight]);
  return (
    <main className="content content-narrow">
      <Link href="/dashboard" className="back-link"><ArrowLeftIcon size={16} />{t("Lộ trình", "Plan")}</Link>
      <section className="card card-pad locked-card">
        <span className="locked-icon"><LockIcon size={22} /></span>
        <h1>{t(`Ngày ${data.day.day_number} chưa mở khóa`, `Day ${data.day.day_number} is locked`)}</h1>
        <p className="muted">{unlocksTonight
          ? t(
            `Mỗi ngày mở một bài để bạn xây thói quen. Bài này mở lúc 00:00${remaining !== null ? ` — còn ${formatCountdown(remaining, locale)}` : ""}.`,
            `One lesson unlocks per day to build the habit. This one opens at midnight${remaining !== null ? ` — in ${formatCountdown(remaining, locale)}` : ""}.`,
          )
          : previous >= 1 && !data.previous_completed_local_date
            ? t(`Hoàn thành Ngày ${previous} trước, bài này sẽ mở vào ngày hôm sau.`, `Finish day ${previous} first; this lesson opens the following day.`)
            : t("Bài này sẽ mở khi bạn tới ngày tương ứng trong lộ trình.", "This lesson opens when you reach it in your plan.")}</p>
        <Link className="button button-primary" href="/dashboard">{t("Về bài hôm nay", "Go to today's practice")}<ArrowRightIcon /></Link>
      </section>
    </main>
  );
}

export function DayView({ data, autoFeedbackId }: { data: DayData; autoFeedbackId: string | null }) {
  const t = useT();
  const router = useRouter();
  const confirm = useConfirm();
  const [script, setScript] = useState(data.day.script ?? "");
  const [scriptBusy, setScriptBusy] = useState(false);
  const [scriptError, setScriptError] = useState("");
  const [mode, setMode] = useState<Mode>("video");
  const requestedRef = useRef(false);
  const locked = data.status === "locked";
  const dayNumber = data.day.day_number;
  const theme = WEEK_THEMES[data.day.week_theme];

  useEffect(() => {
    try {
      const saved = localStorage.getItem(MODE_KEY);
      if (saved === "audio" || saved === "video") setMode(saved);
    } catch { /* storage may be unavailable */ }
  }, []);

  useEffect(() => {
    if (!autoFeedbackId) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("feedback");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [autoFeedbackId]);

  const requestScript = useCallback(async (regenerate: boolean) => {
    setScriptBusy(true);
    setScriptError("");
    try {
      const response = await fetch(`/api/plan/days/${dayNumber}/script${regenerate ? "?regenerate=1" : ""}`, { method: "POST" });
      const result = await response.json() as { error?: string; script?: string };
      if (!response.ok || !result.script) throw new Error(result.error || "script_error");
      setScript(result.script);
    } catch (cause) {
      setScriptError(cause instanceof Error ? cause.message : "script_error");
    } finally {
      setScriptBusy(false);
    }
  }, [dayNumber]);

  useEffect(() => {
    if (locked || script || requestedRef.current) return;
    requestedRef.current = true;
    void requestScript(false);
  }, [locked, script, requestScript]);

  // Once today's take exists, warm up tomorrow's script so the next session opens instantly.
  const nextDayNumber = data.status === "completed" && dayNumber < data.total_days ? dayNumber + 1 : null;
  usePrefetchScript(nextDayNumber);

  if (locked) return <LockedDay data={data} />;

  const stats = script ? scriptStats(script, data.plan.language) : null;
  const chooseMode = (next: Mode) => {
    setMode(next);
    try { localStorage.setItem(MODE_KEY, next); } catch { /* ignore */ }
  };
  const coaching = data.coaching;

  return (
    <main className="content day-page">
      <nav className="day-nav" aria-label={t("Điều hướng ngày", "Day navigation")}>
        <Link href="/dashboard" className="back-link"><ArrowLeftIcon size={16} />{t("Lộ trình", "Plan")}</Link>
        <div className="day-nav-steps">
          {dayNumber > 1 && <Link href={`/day/${dayNumber - 1}`}>{t(`Ngày ${dayNumber - 1}`, `Day ${dayNumber - 1}`)}</Link>}
        </div>
      </nav>

      <header className="day-head">
        <span className="eyebrow">{t(`Ngày ${String(dayNumber).padStart(2, "0")} · Tuần ${theme.week} · ${theme.vi}`, `Day ${String(dayNumber).padStart(2, "0")} · Week ${theme.week} · ${theme.en}`)}</span>
        <h1 className="section-title">{data.day.title}</h1>
        <p className="day-goal"><strong>{t("Kỹ năng hôm nay:", "Today's skill:")}</strong> {data.day.goal}</p>
        {data.status === "completed" && <span className="badge badge-brand">{t("Đã hoàn thành", "Completed")}</span>}
      </header>

      <div className="day-layout">
        <section className="card practice-card" aria-labelledby="practice-title">
          <h2 id="practice-title" className="card-title">{data.takes.length ? t("Ghi thêm một lần", "Record another take") : t("Sẵn sàng ghi hình", "Ready to record")}</h2>
          <div className="segmented mode-switch" role="group" aria-label={t("Chế độ ghi", "Recording mode")}>
            <button type="button" aria-pressed={mode === "video"} onClick={() => chooseMode("video")}><CameraIcon />{t("Video", "Video")}</button>
            <button type="button" aria-pressed={mode === "audio"} onClick={() => chooseMode("audio")}><MicrophoneIcon />{t("Chỉ âm thanh", "Audio only")}</button>
          </div>
          <Link
            className={`button button-primary button-lg button-block${script && !scriptBusy ? "" : " disabled"}`}
            aria-disabled={!script || scriptBusy}
            href={script && !scriptBusy ? `/record?day=${dayNumber}&kind=${mode}` : "#"}
            onClick={(event) => { if (!script || scriptBusy) event.preventDefault(); }}
          >
            {mode === "video" ? <CameraIcon /> : <MicrophoneIcon />}{t("Bắt đầu ghi", "Start recording")}
          </Link>
          <ul className="practice-tips">
            <li>{t("Đọc to kịch bản một lượt trước khi ghi.", "Read the script aloud once before recording.")}</li>
            <li>{t("Nhìn vào ống kính, mỉm cười ở câu đầu.", "Look at the lens and smile on the first line.")}</li>
            <li>{t("Vấp thì cứ nói tiếp — AI chấm cả bài, không chấm từng chữ.", "If you stumble, keep going — AI reviews the whole take.")}</li>
          </ul>
          {!coaching.unlimited && (
            <p className="practice-quota"><SparkleIcon size={15} />{coaching.remaining > 0
              ? t("Gói miễn phí: AI sẽ nhận xét bản ghi đầu tiên của bạn.", "Free plan: AI reviews your first recording.")
              : <>{t("Đã dùng lượt nhận xét AI miễn phí.", "Free AI review used.")} <Link href="/pricing">{t("Nâng cấp Pro", "Upgrade to Pro")}</Link></>}</p>
          )}
        </section>

        <section className="card script-card" aria-labelledby="script-title">
          <header className="script-head">
            <h2 id="script-title" className="card-title"><ScrollTextIcon size={19} />{t("Kịch bản của bạn", "Your script")}</h2>
            {script && !data.takes.length && (
              <button type="button" className="button button-quiet button-sm" disabled={scriptBusy} onClick={async () => {
                const ok = await confirm({
                  title: t("Viết lại kịch bản?", "Rewrite the script?"),
                  message: t("AI sẽ viết một kịch bản mới cho cùng chủ đề. Kịch bản hiện tại sẽ được thay thế.", "AI writes a new script on the same topic. The current one is replaced."),
                  confirmLabel: t("Viết lại", "Rewrite"),
                  cancelLabel: t("Giữ nguyên", "Keep it"),
                });
                if (ok) void requestScript(true);
              }}><RefreshIcon />{t("Viết lại", "Rewrite")}</button>
            )}
          </header>
          {stats && (
            <p className="script-stats">
              <ClockIcon />
              {t(`${stats.units} ${stats.unit === "char" ? "ký tự" : data.plan.language.toLowerCase().startsWith("vi") ? "tiếng" : "từ"} · khoảng ${stats.seconds} giây ở nhịp tự nhiên`,
                `${stats.units} ${stats.unit === "char" ? "characters" : "words"} · about ${stats.seconds}s at a natural pace`)}
            </p>
          )}
          {scriptBusy && (
            <div className="script-loading" role="status">
              <p className="muted"><span className="spinner" />{t("AI đang viết kịch bản riêng cho bạn… thường mất 20–40 giây.", "AI is writing your personal script… usually 20–40 seconds.")}</p>
              {[92, 100, 86, 97, 64].map((width, index) => <span key={index} className="skeleton" style={{ width: `${width}%` }} />)}
            </div>
          )}
          {scriptError && !scriptBusy && (
            <div className="stack">
              <p className="error">{scriptErrorMessage(scriptError, t)}</p>
              <button type="button" className="button button-secondary button-sm" onClick={() => void requestScript(Boolean(script) && scriptError !== "has_recordings")}><RefreshIcon />{t("Thử lại", "Retry")}</button>
            </div>
          )}
          {script && !scriptBusy && <p className="script-text" lang={data.plan.language}>{script}</p>}
          {script && <p className="hint">{t("Đọc nguyên văn — không cần học thuộc. Teleprompter sẽ cuộn theo giọng bạn.", "Read it verbatim — no memorising. The teleprompter follows your voice.")}</p>}
        </section>
      </div>

      <section className="takes" aria-labelledby="takes-title">
        <h2 id="takes-title" className="takes-title">{t(`Các lần ghi (${data.takes.length})`, `Your takes (${data.takes.length})`)}</h2>
        {!data.takes.length && <p className="muted">{t("Bản ghi của bạn và nhận xét AI sẽ xuất hiện ở đây.", "Your takes and AI feedback will appear here.")}</p>}
        {data.takes.map((recording, index) => (
          <RecordingPlayer
            key={recording.id}
            recording={recording}
            planLanguage={data.plan.language}
            timezone={data.viewer.timezone}
            isPro={data.viewer.is_pro}
            aiLocked={aiLockedFor(coaching, recording.id)}
            autoFeedback={recording.id === autoFeedbackId}
            lazyFeedback={index > 0 && recording.id !== autoFeedbackId}
            title={t(`Lần ghi ${data.takes.length - index}`, `Take ${data.takes.length - index}`)}
            onDeleted={() => router.refresh()}
          />
        ))}
      </section>
    </main>
  );
}
