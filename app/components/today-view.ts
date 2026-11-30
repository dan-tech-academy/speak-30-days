/* The strings, links and layout choice of the Today screen (Main, DeskToday, Done), built from the
   Today loader. Pure, so the server markup and the client islands share them. Imports are relative
   because vitest, which tests this file, does not resolve the "@/" path alias. */
import { formatCountdown } from "../../lib/format";
import type { TodayJourney, TodayView } from "../../lib/journeys";

/**
 * Which drawing /today renders.
 * - "main-and-desk": Main below 900px and DeskToday from 900px. Both draw only journeys that wait, and
 *   the state with no journey.
 * - "main-column": Main in the centred phone column. A journey recorded today, or one that opens later,
 *   has a tile only on the phone artboards (Done), so large screens show the phone layout.
 * - "done-column": Done in the centred phone column, after "Done for today" on that journey.
 */
export type TodayLayout = "main-and-desk" | "main-column" | "done-column";

export function todayLayout(journeys: TodayView["journeys"], doneJourneyId: string | undefined): TodayLayout {
  if (doneJourneyId && journeys.some((journey) => journey.id === doneJourneyId && journey.state === "done")) {
    return "done-column";
  }
  return journeys.every((journey) => journey.state === "waiting") ? "main-and-desk" : "main-column";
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

/** "Day 9 done". */
export function doneLine(dayNumber: number): string {
  return `Day ${dayNumber} done`;
}

/** "Day 10 opens in 5 h 12 min". */
export function opensLine(dayNumber: number, opensInMs: number): string {
  return `Day ${dayNumber} opens in ${formatCountdown(opensInMs)}`;
}

/**
 * The line of the delete confirmation, "Its 12 takes are deleted too. This can’t be undone.", in three
 * parts: the artboard interpolates the count, which the browser shapes as a text run of its own.
 */
export function deleteNoteParts(takes: number): [before: string, count: string, after: string] {
  return takes === 1
    ? ["Its ", "1 take", " is deleted too. This can’t be undone."]
    : ["Its ", `${takes} takes`, " are deleted too. This can’t be undone."];
}

/** "New journey" starts the second-journey flow, or opens the upgrade screen on Free while a journey runs. */
export function newJourneyHref(canStartJourney: boolean): string {
  return canStartJourney ? "/journeys/new/goal" : "/pro";
}

function journeyPath(journeyId: string, dayNumber: number): string {
  return `/journeys/${encodeURIComponent(journeyId)}/day/${dayNumber}`;
}

/** "Record Day 9" opens Prep. */
export function prepHref(journeyId: string, dayNumber: number): string {
  return `${journeyPath(journeyId, dayNumber)}/prep`;
}

/** "Watch today's take" opens the take; without one (it was deleted since) it opens the day, as the artboard links it. */
export function todayTakeHref(journeyId: string, dayNumber: number, takeId: string | null): string {
  const day = journeyPath(journeyId, dayNumber);
  return takeId ? `${day}/take/${encodeURIComponent(takeId)}` : day;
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
