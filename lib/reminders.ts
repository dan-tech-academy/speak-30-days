import { addDays, dateInTimezone, getDayAvailability } from "./progress";

export type ReminderDay = { day_number: number; title: string; completed_local_date: string | null };

/** A running journey as the reminder sees it. */
export type ReminderJourney = {
  id: string;
  name: string;
  start_date: string;
  days: number;
  /** Every day of the journey, day 1 first. */
  day_rows: ReminderDay[];
};

export type ReminderCandidate = {
  timezone: string;
  reminder_hour: number;
  reminder_last_sent_date: string | null;
  /** Running journeys in the order they were started. */
  journeys: ReminderJourney[];
};

/** A journey that still waits for today's take, as the reminder lists it ("Day 9: <title>"). */
export type WaitingJourney = { journey_id: string; name: string; day_number: number; day_title: string };

export type ReminderDecision =
  | { send: false }
  | { send: true; local_date: string; waiting: WaitingJourney[] };

/** How many days in a row the reminder goes out while no day is recorded. Mail nobody acts on ends up marked as spam. */
export const REMINDER_DAYS = 7;

/**
 * Whether the reminder has stopped by `today`, until the person records a day. `quietSince` is the first date
 * of the days in a row without a recorded one: the date after the last recorded day, the start of the newest
 * running journey, or the date the person turned the reminder on or changed its time, whichever is latest.
 */
export function reminderStopped(quietSince: string, today: string): boolean {
  return today >= addDays(quietSince, REMINDER_DAYS);
}

export function localHour(date: Date, timezone: string): number {
  const hour = new Intl.DateTimeFormat("en", {
    timeZone: timezone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date).find((part) => part.type === "hour")?.value;
  return Number(hour);
}

export function inReminderWindow(hour: number, reminderHour: number): boolean {
  return reminderHour <= hour && hour <= Math.min(reminderHour + 2, 23);
}

/** The day a journey waits on today; null once something was recorded in it today or nothing is open. */
export function waitingDay(journey: ReminderJourney, today: string): ReminderDay | null {
  return journey.day_rows.find((day) => getDayAvailability(
    day.day_number,
    journey.start_date,
    journey.day_rows,
    today,
    journey.days,
  ) === "available") ?? null;
}

/**
 * At most one reminder a day per person, sent in the reminder window when at least one running journey
 * still waits today. It lists every waiting journey.
 */
export function reminderDecision(candidate: ReminderCandidate, now: Date): ReminderDecision {
  if (!inReminderWindow(localHour(now, candidate.timezone), candidate.reminder_hour)) return { send: false };
  const today = dateInTimezone(now, candidate.timezone);
  if (candidate.reminder_last_sent_date === today) return { send: false };
  const waiting = candidate.journeys.flatMap((journey) => {
    const day = waitingDay(journey, today);
    return day ? [{ journey_id: journey.id, name: journey.name, day_number: day.day_number, day_title: day.title }] : [];
  });
  return waiting.length ? { send: true, local_date: today, waiting } : { send: false };
}
