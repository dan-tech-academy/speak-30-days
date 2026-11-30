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
 * Days open one after another: day 1 from the journey's start date, any later day from the date after
 * the previous day was recorded. A recorded day stays open for more takes; a missed day simply waits.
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
  if (dayNumber === 1) return "available";
  const previous = completions.find((entry) => entry.day_number === dayNumber - 1);
  if (!previous?.completed_local_date || today <= previous.completed_local_date) return "locked";
  return "available";
}

/**
 * The state of every day of a journey, day 1 first. The first day not yet recorded is "today" when it
 * is open; the day after it reads "midnight", since it opens at midnight once today's day is recorded.
 * When nothing is open because a day was recorded today, the next day reads "midnight" itself.
 */
export function dayStates(startDate: string, completions: Completion[], today: string, totalDays: number): DayState[] {
  const done = new Set(completions.filter((entry) => entry.completed_local_date).map((entry) => entry.day_number));
  const states: DayState[] = Array.from({ length: totalDays }, (_, index) => (done.has(index + 1) ? "done" : "locked"));
  const first = states.indexOf("locked") + 1;
  if (first === 0) return states;
  if (getDayAvailability(first, startDate, completions, today, totalDays) === "available") {
    states[first - 1] = "today";
    if (first < totalDays && states[first] === "locked") states[first] = "midnight";
  } else if (getDayAvailability(first, startDate, completions, addDays(today, 1), totalDays) === "available") {
    states[first - 1] = "midnight";
  }
  return states;
}
