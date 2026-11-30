/* Copy shared by the journey screens and their client islands (no server imports). */

/** "1 take", "12 takes". */
export function countLabel(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** "Week 2: Tell a story". */
export function weekTitle(week: { week_number: number; title: string }): string {
  return `Week ${week.week_number}: ${week.title}`;
}

/**
 * The line of the delete confirmation, "Its 12 takes are deleted too. This can’t be undone.", in three
 * text runs: the canvas lays out an interpolated value as a run of its own, and one joined run shifts
 * the glyphs.
 */
export function deleteNoteParts(takes: number): [before: string, count: string, after: string] {
  // A journey with no take has nothing else to lose; its line keeps only the warning (owner, 2026-11-30)
  if (takes === 0) return ["", "", "This can’t be undone."];
  return ["Its ", countLabel(takes, "take"), ` ${takes === 1 ? "is" : "are"} deleted too. This can’t be undone.`];
}

/** Where "New journey" leads: the setup of a second journey, or the upgrade screen on Free while one runs. */
export function newJourneyHref(canStartJourney: boolean): string {
  return canStartJourney ? "/journeys/new/goal" : "/pro";
}

/** The routes of one journey. */
export function journeyHref(id: string, view: "" | "/progress" | "/takes" = ""): string {
  return `/journeys/${encodeURIComponent(id)}${view}`;
}

export function dayHref(id: string, day: number): string {
  return `${journeyHref(id)}/day/${day}`;
}

/** Prep of a day: where "Record Day 9" and "Record another take" lead. */
export function prepHref(id: string, day: number): string {
  return `${dayHref(id, day)}/prep`;
}

/** The feedback (or the self-rating on Free) of one take. */
export function takeHref(id: string, day: number, takeId: string): string {
  return `${dayHref(id, day)}/take/${encodeURIComponent(takeId)}`;
}
