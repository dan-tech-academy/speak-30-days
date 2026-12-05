/** Lengths a journey can have, in days. */
export const JOURNEY_DAYS = [30, 60, 90] as const;
export type JourneyDays = (typeof JOURNEY_DAYS)[number];

/** Lengths a daily take can have, in seconds. */
export const TAKE_SECONDS = [60, 90, 120] as const;
export type TakeSeconds = (typeof TAKE_SECONDS)[number];

/** The goals offered when a journey starts and on Me's speaker profile, in the order they are shown. */
export const JOURNEY_GOAL_KEYS = [
  "personal_brand", "create_content", "spoken_english", "speak_up_in_meetings", "pitch", "teach", "job_interviews",
] as const;
export type JourneyGoal = (typeof JOURNEY_GOAL_KEYS)[number];

/** The words shown for each goal, which the AI also reads. */
export const JOURNEY_GOALS: Record<JourneyGoal, string> = {
  personal_brand: "Build a personal brand",
  create_content: "Create content",
  spoken_english: "Practice spoken English",
  speak_up_in_meetings: "Speak up in meetings",
  pitch: "Pitch to customers and investors",
  teach: "Teach and train",
  job_interviews: "Job interviews",
};

export const MAX_JOURNEY_NAME_LENGTH = 80;
export const MAX_FOCUS_LENGTH = 500;

const WEEK_LENGTH = 7;

/**
 * Days in each week of a journey: weeks of 7 days, and the last week takes what remains
 * (30 days: 7, 7, 7, 9; 60 days: seven weeks of 7 and one of 11; 90 days: eleven of 7 and one of 13).
 */
export function weekLengths(days: number): number[] {
  if (!Number.isInteger(days) || days < 1) throw new RangeError(`A journey has a whole number of days, got ${days}`);
  const weeks = Math.max(1, Math.floor(days / WEEK_LENGTH));
  return Array.from({ length: weeks }, (_, index) => (index < weeks - 1 ? WEEK_LENGTH : days - WEEK_LENGTH * (weeks - 1)));
}

export type WeekRange = { week_number: number; first_day: number; last_day: number };

/** First and last day of every week of a journey. */
export function weekRanges(days: number): WeekRange[] {
  let first = 1;
  return weekLengths(days).map((length, index) => {
    const range = { week_number: index + 1, first_day: first, last_day: first + length - 1 };
    first += length;
    return range;
  });
}

/** The week (from 1) a day belongs to. */
export function weekOfDay(dayNumber: number, days: number): number {
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > days) {
    throw new RangeError(`Day ${dayNumber} is outside a ${days}-day journey`);
  }
  return weekRanges(days).find((week) => dayNumber <= week.last_day)!.week_number;
}
