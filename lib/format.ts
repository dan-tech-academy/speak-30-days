/** English name of a language code ("en" gives "English", "vi" gives "Vietnamese"); the code itself when unknown. */
export function languageName(code: string): string {
  try {
    const name = new Intl.DisplayNames(["en"], { type: "language" }).of(code);
    if (name && name.toLowerCase() !== code.toLowerCase()) return name.charAt(0).toUpperCase() + name.slice(1);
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

/** Time left, rounded up to the minute: "5 h 12 min", or "12 min" under an hour. */
export function formatCountdown(ms: number): string {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours ? `${hours} h ${minutes} min` : `${minutes} min`;
}

/** Length of a take as m:ss ("1:31"); "–" when unknown. */
export function formatClock(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return "–";
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Length of a take or a position on its timeline as mm:ss ("01:31"); "–" when unknown. */
export function formatDuration(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return "–";
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

// Intl puts a narrow no-break space before AM and PM; the design sets a plain space.
function plainSpaces(value: string): string {
  return value.replace(/[  ]/g, " ");
}

/** Date and time in the user's time zone: "Nov 28, 8:14 PM". */
export function formatDateTime(timestamp: number, timezone: string): string {
  return plainSpaces(new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  }).format(new Date(timestamp)));
}

/** Day and month in the user's time zone: "Nov 28". */
export function formatShortDate(timestamp: number, timezone: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: timezone }).format(new Date(timestamp));
}

/** Full date in the user's time zone: "Dec 29, 2026". */
export function formatLongDate(timestamp: number, timezone: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: timezone })
    .format(new Date(timestamp));
}

/** An hour of the day (0 to 23) as a clock time: "8:00 PM", "12:00 PM", "12:00 AM". */
export function formatHour(hour: number): string {
  return `${hour % 12 || 12}:00 ${hour < 12 ? "AM" : "PM"}`;
}

/** "312 MB", "50 GB". */
export function formatBytes(bytes: number): string {
  const formatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  if (bytes >= 1024 ** 3) return `${formatter.format(bytes / 1024 ** 3)} GB`;
  return `${formatter.format(bytes / 1024 ** 2)} MB`;
}

/** Unit label for speaking rate; Vietnamese scripts are counted in syllables because words are written syllable by syllable. */
export function rateUnitLabel(unit: "wpm" | "cpm", planLanguage = ""): string {
  if (unit === "cpm") return "chars/min";
  if (planLanguage.toLowerCase().split(/[-_]/)[0] === "vi") return "syllables/min";
  return "wpm";
}

/**
 * A stored sentence placed after a short label, as the design shows coach notes and skills:
 * "Coach: hold a full beat after your opening line." The first letter is lowered unless the first
 * word is "I" or written in capitals (an acronym such as "AI").
 */
export function withLabel(label: string, sentence: string): string {
  const text = sentence.trim();
  const firstWord = text.split(/\s/, 1)[0] ?? "";
  const keep = firstWord === "I" || firstWord.startsWith("I'") || firstWord.startsWith("I’")
    || (firstWord.length > 1 && firstWord === firstWord.toUpperCase());
  return `${label}: ${keep ? text : text.charAt(0).toLowerCase() + text.slice(1)}`;
}
