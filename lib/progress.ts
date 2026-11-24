export type Completion = {
  day_number: number;
  completed_local_date: string | null;
};

export type Availability = "locked" | "available" | "completed";

export function dateInTimezone(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function calendarDay(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

export function getDayAvailability(
  dayNumber: number,
  startDate: string,
  completions: Completion[],
  today: string,
): Availability {
  if (completions.some((entry) => entry.day_number === dayNumber && entry.completed_local_date)) return "completed";
  if (today < startDate || dayNumber < 1 || dayNumber > 30) return "locked";
  if (dayNumber === 1) return "available";
  const previous = completions.find((entry) => entry.day_number === dayNumber - 1);
  if (!previous?.completed_local_date || today <= previous.completed_local_date) return "locked";
  return "available";
}

export function getCurrentStreak(completions: Completion[], today: string): number {
  const completed = completions
    .filter((entry): entry is Completion & { completed_local_date: string } => Boolean(entry.completed_local_date))
    .sort((a, b) => b.day_number - a.day_number);
  const latest = completed[0];
  if (!latest) return 0;
  const latestDay = calendarDay(latest.completed_local_date);
  const todayDay = calendarDay(today);
  if (todayDay - latestDay > 1 || todayDay < latestDay) return 0;

  let streak = 1;
  let expectedDay = latestDay;
  for (let index = 1; index < completed.length; index += 1) {
    const item = completed[index];
    if (item.day_number !== completed[index - 1].day_number - 1) break;
    expectedDay -= 1;
    if (calendarDay(item.completed_local_date) !== expectedDay) break;
    streak += 1;
  }
  return streak;
}

export function weekTheme(dayNumber: number): "self" | "story" | "opinion" | "persuade" {
  if (dayNumber <= 7) return "self";
  if (dayNumber <= 14) return "story";
  if (dayNumber <= 21) return "opinion";
  return "persuade";
}
