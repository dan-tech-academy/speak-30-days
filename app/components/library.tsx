"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CoachingStatus, RecordingSummary } from "@/lib/practice-data";
import { aiLockedFor } from "@/lib/billing/ai-access";
import { formatBytes } from "@/lib/format";
import { useLocale, useT } from "./app-providers";
import { RecordingPlayer } from "./recording-player";
import { ArrowRightIcon, LibraryIcon } from "./icons";

function groupByDay(recordings: RecordingSummary[]) {
  const groups = new Map<number, RecordingSummary[]>();
  for (const recording of recordings) {
    groups.set(recording.day_number, [...(groups.get(recording.day_number) ?? []), recording]);
  }
  return [...groups.entries()].sort((a, b) => b[0] - a[0]);
}

function DayGroups({ recordings, isPro, coaching, timezone }: { recordings: RecordingSummary[]; isPro: boolean; coaching: CoachingStatus; timezone: string }) {
  const t = useT();
  const router = useRouter();
  return (
    <>
      {groupByDay(recordings).map(([dayNumber, takes]) => (
        <section key={dayNumber} className="library-day">
          <h2>
            <span className="library-day-number">{t(`Ngày ${String(dayNumber).padStart(2, "0")}`, `Day ${String(dayNumber).padStart(2, "0")}`)}</span>
            <span>{takes[0].day_title}</span>
          </h2>
          {takes.map((recording) => (
            <RecordingPlayer
              key={recording.id}
              recording={recording}
              planLanguage={recording.plan_language}
              timezone={timezone}
              isPro={isPro}
              aiLocked={aiLockedFor(coaching, recording.id)}
              lazyFeedback
              onDeleted={() => router.refresh()}
            />
          ))}
        </section>
      ))}
    </>
  );
}

export function Library({
  recordings,
  isPro,
  coaching,
  timezone,
  storageUsed,
  storageQuota,
}: {
  recordings: RecordingSummary[];
  isPro: boolean;
  coaching: CoachingStatus;
  timezone: string;
  storageUsed: number;
  storageQuota: number;
}) {
  const t = useT();
  const locale = useLocale();
  const active = recordings.filter((recording) => recording.plan_status === "active");
  const archived = recordings.filter((recording) => recording.plan_status !== "active");
  const dayOne = active.filter((recording) => recording.day_number === 1).at(-1);
  const latest = active[0];
  const days = new Set(active.map((recording) => recording.day_number)).size;
  const usage = storageQuota ? Math.min(1, storageUsed / storageQuota) : 0;

  return (
    <main className="content library-page">
      <header className="page-head">
        <div>
          <span className="eyebrow">{t("Thư viện", "Library")}</span>
          <h1 className="section-title">{t("Các bản ghi của bạn", "Your recordings")}</h1>
          <p className="muted">{t(`${active.length} bản ghi trong ${days} ngày của lộ trình hiện tại.`, `${active.length} takes across ${days} days of your current plan.`)}</p>
        </div>
        <div className="storage-mini" aria-label={t("Dung lượng lưu trữ", "Storage")}>
          <span>{formatBytes(storageUsed, locale)} / {formatBytes(storageQuota, locale)}</span>
          <div className={`meter${usage >= 0.8 ? " is-warn" : ""}`}><span style={{ width: `${usage * 100}%` }} /></div>
        </div>
      </header>

      {dayOne && latest && dayOne.id !== latest.id && (
        <section className="card card-pad compare-card">
          <h2 className="card-title">{t("Ngày 1 và lần ghi mới nhất", "Day 1 vs your latest take")}</h2>
          <p className="muted">{t("Xem hai bản cạnh nhau để thấy giọng nói, tốc độ và sự tự tin đã thay đổi thế nào.", "Watch them side by side to hear how your voice, pace and confidence have changed.")}</p>
          <div className="compare-grid">
            {[dayOne, latest].map((recording, index) => (
              <figure key={recording.id}>
                {recording.kind === "video"
                  ? <video controls playsInline preload="metadata" src={`/api/recordings/${recording.id}/media`} />
                  : <audio controls preload="metadata" src={`/api/recordings/${recording.id}/media`} />}
                <figcaption><strong>{index === 0 ? t("Ngày 1", "Day 1") : t(`Ngày ${recording.day_number}`, `Day ${recording.day_number}`)}</strong> · {recording.day_title}</figcaption>
              </figure>
            ))}
          </div>
          <Link className="button button-quiet button-sm" href="/progress">{t("Xem biểu đồ tiến bộ", "See progress charts")}<ArrowRightIcon size={16} /></Link>
        </section>
      )}

      {recordings.length === 0 ? (
        <section className="card card-pad empty-state">
          <span className="empty-icon"><LibraryIcon size={26} /></span>
          <h2>{t("Chưa có bản ghi nào", "No recordings yet")}</h2>
          <p className="muted">{t("Bản ghi đầu tiên của bạn sẽ xuất hiện ở đây cùng nhận xét AI.", "Your first take will appear here with its AI feedback.")}</p>
          <Link className="button button-primary" href="/dashboard">{t("Bắt đầu bài hôm nay", "Start today's practice")}<ArrowRightIcon /></Link>
        </section>
      ) : (
        <DayGroups recordings={active} isPro={isPro} coaching={coaching} timezone={timezone} />
      )}

      {archived.length > 0 && (
        <details className="archived">
          <summary>{t(`Lộ trình trước (${archived.length} bản ghi)`, `Previous plans (${archived.length} takes)`)}</summary>
          <DayGroups recordings={archived} isPro={isPro} coaching={coaching} timezone={timezone} />
        </details>
      )}
    </main>
  );
}
