import { describe, expect, it } from "vitest";
import { CLOCK_HOURS, toClockTime, toHourOfDay } from "./reminder-time";

describe("reminder time", () => {
  it("shows an hour of the day as a clock hour and AM or PM", () => {
    expect(toClockTime(20)).toEqual({ hour: 8, pm: true });
    expect(toClockTime(0)).toEqual({ hour: 12, pm: false });
    expect(toClockTime(12)).toEqual({ hour: 12, pm: true });
    expect(toClockTime(7)).toEqual({ hour: 7, pm: false });
    expect(toClockTime(23)).toEqual({ hour: 11, pm: true });
  });

  it("turns a clock hour and AM or PM back into the hour of the day", () => {
    expect(toHourOfDay({ hour: 8, pm: true })).toBe(20);
    expect(toHourOfDay({ hour: 12, pm: false })).toBe(0);
    expect(toHourOfDay({ hour: 12, pm: true })).toBe(12);
    expect(toHourOfDay({ hour: 1, pm: false })).toBe(1);
  });

  it("covers every hour of the day once", () => {
    const hours = [false, true].flatMap((pm) => CLOCK_HOURS.map((hour) => toHourOfDay({ hour, pm })));
    expect([...hours].sort((a, b) => a - b)).toEqual(Array.from({ length: 24 }, (_, hour) => hour));
    for (let hour = 0; hour < 24; hour += 1) expect(toHourOfDay(toClockTime(hour))).toBe(hour);
  });
});
