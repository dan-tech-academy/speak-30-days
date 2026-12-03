/* The strings, links and layout choice of the Today screen (Main, DeskToday, Done, DeskDone), built
   from the Today loader. Pure, so the server markup and the client islands share them. Imports are
   relative because vitest, which tests this file, does not resolve the "@/" path alias. */
import { formatCountdown, formatHour } from "../../lib/format";
import type { TodayJourney, TodayView } from "../../lib/journeys";
import { dayHref, takeHref } from "./journeys-text";

/**
 * Which drawings /today renders; each pair is the phone markup below 900px and the large-screen markup
 * from 900px.
 * - "today": Main and DeskToday, with every running journey, or the state with none.
 * - "done": Done and DeskDone, after "Done for today" on a journey recorded today.
 */
export type TodayLayout = "today" | "done";

export function todayLayout(journeys: TodayView["journeys"], doneJourneyId: string | undefined): TodayLayout {
  const recorded = journeys.some((journey) => journey.id === doneJourneyId && journey.state === "done");
  return recorded ? "done" : "today";
}

/** "Hi, Dan"; without a name in the speaker profile only the greeting stays. */
export function greeting(name: string | null): string {
  return name ? `Hi, ${name}` : "Hi";
}

/** "Cut. Nice work, Dan."; without a name in the speaker profile it ends after "work". */
export function doneTitle(name: string | null): string {
  return name ? `Cut. Nice work, ${name}.` : "Cut. Nice work.";
}

/** "Day 9 of 30: The demo that broke in front of 40 developers". */
export function dayLine(journey: { days: number; day_number: number; day_title: string }): string {
  return `Day ${journey.day_number} of ${journey.days}: ${journey.day_title}`;
}

/** "Record Day 9". */
export function recordLabel(dayNumber: number): string {
  return `Record Day ${dayNumber}`;
}

/** "Record Day 10 now": on Pro, the next day's Prep in place of the countdown to it. */
export function recordNowLabel(dayNumber: number): string {
  return `Record Day ${dayNumber} now`;
}

/** "Day 9 done". */
export function doneLine(dayNumber: number): string {
  return `Day ${dayNumber} done`;
}

/** "Day 10 opens in 5 h 12 min". */
export function opensLine(dayNumber: number, opensInMs: number): string {
  return `Day ${dayNumber} opens in ${formatCountdown(opensInMs)}`;
}

/** "8:00 PM": the reminder hour on the time button of Done and DeskDone. */
export function reminderTime(hour: number): string {
  return formatHour(hour);
}

/** "Change reminder time, now 8:00 PM": the name of that time button. */
export function reminderTimeLabel(hour: number): string {
  return `Change reminder time, now ${reminderTime(hour)}`;
}

/** "Watch today's take" opens the take; without one (it was deleted since) it opens the day, as the artboard links it. */
export function todayTakeHref(journeyId: string, dayNumber: number, takeId: string | null): string {
  return takeId ? takeHref(journeyId, dayNumber, takeId) : dayHref(journeyId, dayNumber);
}

export type ScriptPrefetch = { journeyId: string; dayNumber: number };

/**
 * The scripts Today asks the server to write ahead, so Prep opens at once: the open day of every
 * journey that waits, and the next day of every journey recorded today. A journey that opens later has
 * nothing the server would write yet.
 */
export function scriptPrefetches(journeys: TodayJourney[]): ScriptPrefetch[] {
  return journeys.flatMap((journey): ScriptPrefetch[] => {
    if (journey.state === "waiting") return [{ journeyId: journey.id, dayNumber: journey.day_number }];
    if (journey.state === "done" && journey.next_day_number > journey.day_number) {
      return [{ journeyId: journey.id, dayNumber: journey.next_day_number }];
    }
    return [];
  });
}
