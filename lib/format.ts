import type { Locale } from "./locale";

export type WeekTheme = "self" | "story" | "opinion" | "persuade";

export const WEEK_THEMES: Record<WeekTheme, { week: number; vi: string; en: string; viHint: string; enHint: string }> = {
  self: { week: 1, vi: "Giới thiệu bản thân", en: "Introduce yourself", viHint: "Bạn là ai, làm gì và vì sao.", enHint: "Who you are, what you do and why." },
  story: { week: 2, vi: "Kể chuyện", en: "Storytelling", viHint: "Tình huống, nút thắt, bước ngoặt, bài học.", enHint: "Situation, conflict, turning point, lesson." },
  opinion: { week: 3, vi: "Nêu quan điểm", en: "Your point of view", viHint: "Chọn một lập trường và bảo vệ nó.", enHint: "Take a position and defend it." },
  persuade: { week: 4, vi: "Thuyết phục & nhìn lại", en: "Persuade & reflect", viHint: "Kêu gọi hành động; ngày 30 nhìn lại hành trình.", enHint: "Call to action; day 30 looks back." },
};

export function languageName(code: string, locale: Locale): string {
  try {
    const name = new Intl.DisplayNames([locale === "vi" ? "vi" : "en"], { type: "language" }).of(code);
    if (name && name.toLowerCase() !== code.toLowerCase()) return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
  } catch { /* fall back to the raw code */ }
  return code;
}

/** Milliseconds until the next local midnight in `timezone`. */
export function msUntilLocalMidnight(timezone: string, now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const elapsed = (value("hour") * 3600 + value("minute") * 60 + value("second")) * 1000 + now.getMilliseconds();
  return Math.max(0, 24 * 3600 * 1000 - elapsed);
}

export function formatCountdown(ms: number, locale: Locale): string {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (locale === "vi") return hours ? `${hours} giờ ${minutes} phút` : `${minutes} phút`;
  return hours ? `${hours}h ${minutes}m` : `${minutes} min`;
}

export function formatClock(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return "–";
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function formatDateTime(timestamp: number, locale: Locale, options: Intl.DateTimeFormatOptions = {}): string {
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    ...options,
  }).format(new Date(timestamp));
}

export function formatBytes(bytes: number, locale: Locale): string {
  const formatter = new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: 1 });
  if (bytes >= 1024 ** 3) return `${formatter.format(bytes / 1024 ** 3)} GB`;
  return `${formatter.format(bytes / 1024 ** 2)} MB`;
}

/** Unit label for speaking rate; Vietnamese scripts are counted in syllables because words are written syllable by syllable. */
export function rateUnitLabel(unit: "wpm" | "cpm", locale: Locale, planLanguage = ""): string {
  if (unit === "cpm") return locale === "vi" ? "ký tự/phút" : "chars/min";
  if (planLanguage.toLowerCase().split(/[-_]/)[0] === "vi") return locale === "vi" ? "tiếng/phút" : "syllables/min";
  return locale === "vi" ? "từ/phút" : "wpm";
}
