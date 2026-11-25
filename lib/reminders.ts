import { dateInTimezone, getCurrentStreak, getDayAvailability } from "./progress";

export type ReminderCandidate = {
  timezone: string;
  reminder_hour: number;
  reminder_last_sent_date: string | null;
  plan_start_date: string;
  days: Array<{ day_number: number; title: string; completed_local_date: string | null }>;
};

export type ReminderDecision =
  | { send: false }
  | {
      send: true;
      kind: "daily" | "streak_risk";
      local_date: string;
      day_number: number;
      day_title: string;
      streak: number;
    };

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

export function reminderDecision(candidate: ReminderCandidate, now: Date): ReminderDecision {
  if (!inReminderWindow(localHour(now, candidate.timezone), candidate.reminder_hour)) return { send: false };
  const today = dateInTimezone(now, candidate.timezone);
  if (candidate.reminder_last_sent_date === today) return { send: false };
  if (candidate.days.some((day) => day.completed_local_date === today)) return { send: false };

  const nextDay = candidate.days
    .filter((day) => getDayAvailability(
      day.day_number,
      candidate.plan_start_date,
      candidate.days,
      today,
    ) === "available")
    .sort((a, b) => a.day_number - b.day_number)[0];
  if (!nextDay) return { send: false };

  const streak = getCurrentStreak(candidate.days, today);
  return {
    send: true,
    kind: streak > 0 ? "streak_risk" : "daily",
    local_date: today,
    day_number: nextDay.day_number,
    day_title: nextDay.title,
    streak,
  };
}
