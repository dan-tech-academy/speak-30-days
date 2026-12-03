import type { DayState } from "@/lib/progress";

/** What a Rewrite leaves alone, on a day with takes: they keep the script they were recorded with. */
export function takesKeepLine(takeCount: number): string | null {
  if (takeCount <= 0) return null;
  return takeCount === 1
    ? "Your take keeps the script it was recorded with."
    : `Your ${takeCount} takes keep the script they were recorded with.`;
}

/**
 * Why a day is not open on Free: the next day opens at midnight (as drawn on PrepLockedFreeDialog); a day
 * further ahead opens the day after the one before it is recorded. Pro opens every day either way.
 */
export function lockedDayNote(dayNumber: number, dayState: DayState): string {
  const pro = "Pro opens every day of your journey.";
  if (dayState === "midnight") return `On Free, Day ${dayNumber} opens at midnight. ${pro}`;
  if (dayNumber > 1) return `On Free, Day ${dayNumber} opens the day after you record Day ${dayNumber - 1}. ${pro}`;
  return pro;
}

/**
 * Where Prep's back link goes: Today from today's day or a recorded one; the journey from a day that is not
 * open yet (PrepLockedFree, PrepAheadPro).
 */
export function prepBack(dayState: DayState, journeyId: string): { href: string; label: string } {
  return dayState === "midnight" || dayState === "locked"
    ? { href: `/journeys/${journeyId}`, label: "Journey" }
    : { href: "/today", label: "Today" };
}
