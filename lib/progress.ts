export type Completion = {
  day_number: number;
  completed_local_date: string | null;
};

export type Availability = "locked" | "available" | "completed";

/**
 * How a journey's plan shows a day: recorded ("done"), the day to record today ("today"), the day that
 * opens at the next local midnight ("midnight") or locked.
 */
export type DayState = "done" | "today" | "midnight" | "locked";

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

/** The calendar date `days` after a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/**
 * The journey's rhythm, one new day a day: only the first day not yet recorded opens, from the start date,
 * and only on a date after the journey's latest new day was recorded. For a journey recorded in order this
 * is day 1 on the start date and any later day from the date after the previous day was recorded; a day a
 * Pro account recorded ahead counts as that date's practice, and the next day in order opens the date after.
 * A recorded day stays open for more takes; a missed day simply waits. Plan-blind on purpose: who may record
 * a day that is not open is `canRecordDay`'s question.
 */
export function getDayAvailability(
  dayNumber: number,
  startDate: string,
  completions: Completion[],
  today: string,
  totalDays: number,
): Availability {
  if (completions.some((entry) => entry.day_number === dayNumber && entry.completed_local_date)) return "completed";
  if (today < startDate || dayNumber < 1 || dayNumber > totalDays) return "locked";
  const recorded = new Set(completions.filter((entry) => entry.completed_local_date).map((entry) => entry.day_number));
  let first = 1;
  while (recorded.has(first)) first += 1;
  if (dayNumber !== first) return "locked";
  const latest = completions.reduce<string>((max, entry) => (entry.completed_local_date && entry.completed_local_date > max ? entry.completed_local_date : max), "");
  return today > latest ? "available" : "locked";
}

/**
 * Whether a take may be recorded for a day: Pro records any day of a journey, Free the days its rhythm has
 * opened (and the recorded ones, for more takes).
 */
export function canRecordDay(availability: Availability, pro: boolean): boolean {
  return pro || availability !== "locked";
}

/**
 * The state of every day of a journey, day 1 first. The first day not yet recorded is "today" when it
 * is open; the next day not yet recorded after it reads "midnight", since it opens at midnight once
 * today's day is recorded. When nothing is open because a new day was recorded today, the first day not
 * yet recorded reads "midnight" itself.
 */
export function dayStates(startDate: string, completions: Completion[], today: string, totalDays: number): DayState[] {
  const done = new Set(completions.filter((entry) => entry.completed_local_date).map((entry) => entry.day_number));
  const states: DayState[] = Array.from({ length: totalDays }, (_, index) => (done.has(index + 1) ? "done" : "locked"));
  const first = states.indexOf("locked") + 1;
  if (first === 0) return states;
  if (getDayAvailability(first, startDate, completions, today, totalDays) === "available") {
    states[first - 1] = "today";
    const next = states.indexOf("locked", first);
    if (next >= 0) states[next] = "midnight";
  } else if (getDayAvailability(first, startDate, completions, addDays(today, 1), totalDays) === "available") {
    states[first - 1] = "midnight";
  }
  return states;
}
