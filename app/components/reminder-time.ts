/** The twelve hours of the reminder time dialog, in the order it shows them. */
export const CLOCK_HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

/** A whole hour as the dialog shows it: one of the twelve clock hours, and AM or PM. */
export type ClockTime = { hour: number; pm: boolean };

/** An hour of the day (0 to 23) as a clock hour and AM or PM: 0 is 12 AM, 12 is 12 PM, 20 is 8 PM. */
export function toClockTime(hourOfDay: number): ClockTime {
  return { hour: hourOfDay % 12 || 12, pm: hourOfDay >= 12 };
}

/** The hour of the day (0 to 23) of a clock hour and AM or PM. */
export function toHourOfDay({ hour, pm }: ClockTime): number {
  return (hour % 12) + (pm ? 12 : 0);
}
