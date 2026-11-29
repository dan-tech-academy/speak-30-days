"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { normalizeFiller } from "@/lib/fillers";
import { rateUnitLabel } from "@/lib/format";
import { paceVerdict } from "@/lib/pace";
import { useLocale, useT } from "./app-providers";
import { CheckIcon, RefreshIcon, SparkleIcon, TargetIcon } from "./icons";

export type FeedbackMetrics = {
  duration_ms?: number;
  speaking_ms?: number;
  rate: number;
  rate_unit: "wpm" | "cpm";
  target_rate: number;
  natural_rate?: { min: number; max: number } | null;
  filler_count: number;
  fillers: { text: string; start_ms: number }[];
  long_pauses: number;
  longest_pause_ms?: number;
  script_coverage: number;
};

export type FeedbackData = {
  status: "processing" | "ready" | "failed" | null;
  metrics?: FeedbackMetrics | null;
  feedback?: { summary: string; strengths: string[]; improvements: { title: string; detail: string; drill: string }[]; next_focus: string } | null;
  transcript_text?: string | null;
  error?: string | null;
  regenerate_error?: string;
};

function useFeedback(recordingId: string, { load, autoStart }: { load: boolean; autoStart: boolean }) {
  const [data, setData] = useState<FeedbackData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const autoStarted = useRef(false);

  const submit = useCallback(async (regenerate = false) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/recordings/${recordingId}/feedback${regenerate ? "?regenerate=1" : ""}`, { method: "POST" });
      const result = await response.json() as FeedbackData & { error?: string };
      if (!response.ok) {
        setError(result.error || "feedback_request_failed");
        return;
      }
      setData(result);
    } catch {
      setError("feedback_request_failed");
    } finally {
      setBusy(false);
    }
  }, [recordingId]);

  useEffect(() => {
    if (!load) return;
    let active = true;
    void (async () => {
      try {
        const response = await fetch(`/api/recordings/${recordingId}/feedback`);
        const result = await response.json() as FeedbackData;
        if (!active || !response.ok) return;
        setData(result);
        if (autoStart && result.status === null && !autoStarted.current) {
          autoStarted.current = true;
          await submit();
        }
      } catch {
        if (active) setError("feedback_request_failed");
      }
    })();
    return () => { active = false; };
  }, [recordingId, load, autoStart, submit]);

  useEffect(() => {
    if (data?.status !== "processing") return;
    let active = true;
    const timer = window.setInterval(() => {
      void fetch(`/api/recordings/${recordingId}/feedback`)
        .then(async (response) => { if (active && response.ok) setData(await response.json() as FeedbackData); })
        .catch(() => undefined);
    }, 4000);
    return () => { active = false; window.clearInterval(timer); };
  }, [recordingId, data?.status]);

  return { data, busy, error, submit };
}

function errorMessage(code: string, t: (vi: string, en: string) => string) {
  switch (code) {
    case "feedback_source_too_large": return t("Bản video cũ này quá lớn để phân tích. Các bản ghi mới sẽ có nhận xét tự động.", "This older video is too large to analyse. New recordings get feedback automatically.");
    case "no_speech": return t("Không nhận diện đủ lời nói trong bản ghi. Hãy kiểm tra micro rồi ghi lại.", "Not enough speech was recognised. Check your microphone and record again.");
    case "transcribe_failed": return t("Không thể chép lời bản ghi. Hãy thử lại.", "Couldn't transcribe this take. Please retry.");
    case "feedback_interrupted": return t("Lượt phân tích trước bị gián đoạn. Hãy thử lại.", "The previous analysis was interrupted. Please retry.");
    case "ai_rate_limited": return t("Bạn đã dùng hết lượt AI hôm nay. Hãy thử lại vào ngày mai.", "You've used today's AI allowance. Try again tomorrow.");
    case "ai_unavailable": return t("AI đang tạm thời không khả dụng. Hãy thử lại sau.", "AI is temporarily unavailable. Please try again later.");
    case "feedback_in_progress": return t("Nhận xét đang được tạo.", "Feedback is already being generated.");
    case "coach_unavailable": return t("Đã đo các chỉ số nhưng chưa viết được nhận xét chi tiết. Hãy thử lại.", "Metrics are ready but the written feedback isn't. Please retry.");
    default: return t("Không thể tạo nhận xét. Hãy thử lại.", "Couldn't generate feedback. Please retry.");
  }
}

function PaceGauge({ metrics, planLanguage }: { metrics: FeedbackMetrics; planLanguage: string }) {
  const t = useT();
  const locale = useLocale();
  const verdict = paceVerdict(metrics.rate, metrics.target_rate);
  const min = metrics.target_rate * 0.6;
  const max = metrics.target_rate * 1.4;
  const position = Math.min(1, Math.max(0, (metrics.rate - min) / (max - min)));
  const unit = rateUnitLabel(metrics.rate_unit, locale, planLanguage);
  const label = verdict.kind === "on_target"
    ? t("Đúng nhịp 90 giây", "On pace for 90 seconds")
    : verdict.kind === "fast"
      ? t(`Nhanh hơn mục tiêu ${verdict.percent}%`, `${verdict.percent}% faster than target`)
      : t(`Chậm hơn mục tiêu ${verdict.percent}%`, `${verdict.percent}% slower than target`);
  return (
    <div className={`metric-card pace is-${verdict.kind}`}>
      <span className="metric-label">{t("Tốc độ nói", "Pace")}</span>
      <strong className="metric-value">{metrics.rate} <small>{unit}</small></strong>
      <div className="pace-track" role="img" aria-label={`${label}. ${t("Mục tiêu", "Target")} ${metrics.target_rate} ${unit}`}>
        <span className="pace-zone" />
        <span className="pace-marker" style={{ left: `${position * 100}%` }} />
      </div>
      <span className="pace-scale"><span>{t("Chậm", "Slow")}</span><span>{t("Mục tiêu", "Target")} {metrics.target_rate}</span><span>{t("Nhanh", "Fast")}</span></span>
      <span className="metric-note">{label}</span>
    </div>
  );
}

function MetricsGrid({ metrics, planLanguage }: { metrics: FeedbackMetrics; planLanguage: string }) {
  const t = useT();
  const speechMs = metrics.speaking_ms && metrics.speaking_ms > 0 ? metrics.speaking_ms : metrics.duration_ms ?? 60_000;
  const minutes = Math.max(speechMs, 1000) / 60_000;
  const fillersPerMinute = metrics.filler_count / minutes;
  const coverage = Math.round(metrics.script_coverage * 100);
  return (
    <div className="metric-grid">
      <PaceGauge metrics={metrics} planLanguage={planLanguage} />
      <div className={`metric-card ${fillersPerMinute <= 2 ? "is-good" : fillersPerMinute <= 5 ? "is-ok" : "is-watch"}`}>
        <span className="metric-label">{t("Từ đệm", "Filler words")}</span>
        <strong className="metric-value">{metrics.filler_count}</strong>
        <span className="metric-note">{t(`≈ ${fillersPerMinute.toFixed(1)} lần/phút`, `≈ ${fillersPerMinute.toFixed(1)} per minute`)}</span>
      </div>
      <div className={`metric-card ${metrics.long_pauses <= 2 ? "is-good" : metrics.long_pauses <= 5 ? "is-ok" : "is-watch"}`}>
        <span className="metric-label">{t("Ngắt quãng dài", "Long pauses")}</span>
        <strong className="metric-value">{metrics.long_pauses}</strong>
        <span className="metric-note">{metrics.longest_pause_ms ? t(`Dài nhất ${(metrics.longest_pause_ms / 1000).toFixed(1)} giây`, `Longest ${(metrics.longest_pause_ms / 1000).toFixed(1)}s`) : t("Trên 1,5 giây", "Over 1.5 seconds")}</span>
      </div>
      <div className={`metric-card ${coverage >= 90 ? "is-good" : coverage >= 75 ? "is-ok" : "is-watch"}`}>
        <span className="metric-label">{t("Bám kịch bản", "Script coverage")}</span>
        <strong className="metric-value">{coverage}%</strong>
        <div className="meter"><span style={{ width: `${Math.min(100, coverage)}%` }} /></div>
      </div>
    </div>
  );
}

function ProUpsell({ used }: { used: boolean }) {
  const t = useT();
  return (
    <div className="upsell-card">
      <div>
        <strong>{used
          ? t("Bạn đã dùng lượt nhận xét AI miễn phí", "You've used your free AI review")
          : t("Nhận xét AI là tính năng Pro", "AI feedback is a Pro feature")}</strong>
        <p>{t(
          "Gói miễn phí có nhận xét AI cho bản ghi đầu tiên. Nâng cấp Pro để AI đo tốc độ, từ đệm, ngắt quãng và viết gợi ý cho mọi lần ghi.",
          "The free plan includes AI feedback on your first recording. Upgrade to Pro to get pace, filler and pause analysis plus coaching on every take.",
        )}</p>
      </div>
      <Link className="button button-primary button-sm" href="/pricing">{t("Nâng cấp Pro", "Upgrade to Pro")}</Link>
    </div>
  );
}

function Transcript({ text, fillers }: { text: string; fillers: { text: string }[] }) {
  const t = useT();
  const names = [...new Set(fillers.map((filler) => filler.text.trim()).filter(Boolean))];
  const normalized = new Set(names.map(normalizeFiller));
  let parts: string[] = [text];
  if (names.length) {
    const escaped = names.sort((a, b) => b.length - a.length).map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    parts = text.split(new RegExp(`(?<![\\p{L}\\p{N}])(${escaped.join("|")})(?![\\p{L}\\p{N}])`, "giu"));
  }
  return (
    <details className="transcript">
      <summary>{t("Bản chép lời", "Transcript")}{names.length ? <span className="transcript-legend"><mark>{t("từ đệm", "filler")}</mark></span> : null}</summary>
      <p>{parts.map((part, index) => normalized.has(normalizeFiller(part)) && part.trim() ? <mark key={index}>{part}</mark> : <span key={index}>{part}</span>)}</p>
    </details>
  );
}

export function FeedbackPanel({
  recordingId,
  planLanguage,
  isPro,
  aiLocked,
  autoStart = false,
  lazy = false,
  summary,
}: {
  recordingId: string;
  planLanguage: string;
  isPro: boolean;
  /** Free account whose lifetime AI review is already used. */
  aiLocked: boolean;
  autoStart?: boolean;
  lazy?: boolean;
  summary?: { status: string; rate: number | null; rate_unit: "wpm" | "cpm" | null; filler_count: number | null; script_coverage: number | null } | null;
}) {
  const t = useT();
  const locale = useLocale();
  const [expanded, setExpanded] = useState(!lazy);
  const { data, busy, error, submit } = useFeedback(recordingId, { load: expanded, autoStart: autoStart && !aiLocked });
  const processing = busy || data?.status === "processing";
  const showUpsell = error === "pro_required" || (aiLocked && data?.status === null);

  if (!expanded) {
    return (
      <section className="feedback is-collapsed">
        {summary?.status === "ready" && summary.rate !== null ? (
          <div className="feedback-chips">
            <span className="chip">{summary.rate} {rateUnitLabel(summary.rate_unit ?? "wpm", locale, planLanguage)}</span>
            {summary.filler_count !== null && <span className="chip">{t(`${summary.filler_count} từ đệm`, `${summary.filler_count} fillers`)}</span>}
            {summary.script_coverage !== null && <span className="chip">{t("Bám kịch bản", "Coverage")} {Math.round(summary.script_coverage * 100)}%</span>}
          </div>
        ) : <span className="muted">{summary?.status === "processing" ? t("Đang phân tích…", "Analysing…") : t("Chưa có nhận xét AI", "No AI feedback yet")}</span>}
        <button type="button" className="button button-sm button-secondary" onClick={() => setExpanded(true)}>
          <SparkleIcon size={15} />{summary?.status === "ready" ? t("Xem nhận xét", "View feedback") : t("Nhận xét AI", "AI feedback")}
        </button>
      </section>
    );
  }

  return (
    <section className="feedback" aria-live="polite">
      <header className="feedback-head">
        <h3><SparkleIcon size={17} />{t("Nhận xét AI", "AI feedback")}</h3>
        {data?.status === "ready" && !processing && isPro && (
          <button type="button" className="button button-quiet button-sm" onClick={() => void submit(true)}>
            <RefreshIcon />{t("Nhận xét lại", "Regenerate")}
          </button>
        )}
      </header>

      {!data && !error && <div className="feedback-loading"><span className="skeleton" /><span className="skeleton" /></div>}

      {showUpsell && <ProUpsell used={aiLocked || error === "pro_required"} />}

      {data?.status === null && !processing && !showUpsell && (
        <div className="feedback-empty">
          <p className="muted">{t("AI sẽ nghe bản ghi, đo tốc độ, từ đệm, ngắt quãng và viết 3 gợi ý cải thiện.", "AI listens to the take, measures pace, fillers and pauses, and writes three improvements.")}</p>
          <button type="button" className="button button-primary button-sm" onClick={() => void submit()}><SparkleIcon size={15} />{t("Nhận xét bằng AI", "Get AI feedback")}</button>
        </div>
      )}

      {processing && (
        <p className="feedback-progress"><span className="spinner" />{t("AI đang nghe và nhận xét… thường mất 30–60 giây.", "AI is listening and reviewing… usually 30–60 seconds.")}</p>
      )}

      {error && error !== "pro_required" && <p className="error">{errorMessage(error, t)}</p>}
      {data?.error && !["coach_unavailable", "coaching_limit"].includes(data.error) && <p className="error">{errorMessage(data.error, t)}</p>}
      {data?.status === "failed" && !processing && (
        <button type="button" className="button button-secondary button-sm" onClick={() => void submit()}><RefreshIcon />{t("Thử lại", "Retry")}</button>
      )}

      {data?.status === "ready" && data.metrics && !processing && (
        <>
          {data.regenerate_error && <p className="notice">{t("Chưa tạo được nhận xét mới; đang giữ kết quả trước.", "Couldn't create new feedback; keeping the previous result.")} {errorMessage(data.regenerate_error, t)}</p>}
          <MetricsGrid metrics={data.metrics} planLanguage={planLanguage} />
          {data.feedback ? (
            <div className="coach">
              <p className="coach-summary">{data.feedback.summary}</p>
              <div className="coach-columns">
                <div>
                  <h4>{t("Bạn làm tốt", "What worked")}</h4>
                  <ul className="coach-strengths">{data.feedback.strengths.map((item, index) => <li key={index}><CheckIcon size={16} />{item}</li>)}</ul>
                </div>
                <div>
                  <h4>{t("Cải thiện lần tới", "Improve next time")}</h4>
                  <ol className="coach-improvements">
                    {data.feedback.improvements.map((item, index) => (
                      <li key={index}>
                        <strong>{item.title}</strong>
                        <p>{item.detail}</p>
                        <p className="coach-drill"><b>{t("Bài tập:", "Drill:")}</b> {item.drill}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
              <p className="coach-focus"><TargetIcon size={18} /><span><b>{t("Trọng tâm lần tới:", "Next focus:")}</b> {data.feedback.next_focus}</span></p>
            </div>
          ) : data.error === "coach_unavailable" && (isPro || !aiLocked) ? (
            <div className="feedback-empty">
              <p className="muted">{errorMessage("coach_unavailable", t)}</p>
              <button type="button" className="button button-secondary button-sm" onClick={() => void submit(true)}><RefreshIcon />{t("Thử viết nhận xét", "Write feedback")}</button>
            </div>
          ) : null}
          {data.error === "coaching_limit" && !isPro && <ProUpsell used />}
          {data.transcript_text && <Transcript text={data.transcript_text} fillers={data.metrics.fillers ?? []} />}
        </>
      )}
    </section>
  );
}
