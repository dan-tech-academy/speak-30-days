import { describe, expect, it } from "vitest";
import { weekLengths, weekOfDay, weekRanges } from "./journey-rules";

describe("week split", () => {
  it("gives 7-day weeks and lets the last week take the remainder", () => {
    expect(weekLengths(30)).toEqual([7, 7, 7, 9]);
    expect(weekLengths(60)).toEqual([7, 7, 7, 7, 7, 7, 7, 11]);
    expect(weekLengths(90)).toEqual([7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 13]);
  });

  it("covers every day exactly once", () => {
    for (const days of [30, 60, 90]) {
      expect(weekLengths(days).reduce((total, length) => total + length, 0)).toBe(days);
      const ranges = weekRanges(days);
      expect(ranges[0].first_day).toBe(1);
      expect(ranges.at(-1)!.last_day).toBe(days);
      ranges.slice(1).forEach((range, index) => expect(range.first_day).toBe(ranges[index].last_day + 1));
    }
  });

  it("names the week of a day", () => {
    expect(weekRanges(30).map((range) => [range.first_day, range.last_day])).toEqual([[1, 7], [8, 14], [15, 21], [22, 30]]);
    expect(weekOfDay(1, 30)).toBe(1);
    expect(weekOfDay(8, 30)).toBe(2);
    expect(weekOfDay(22, 30)).toBe(4);
    expect(weekOfDay(30, 30)).toBe(4);
    expect(weekOfDay(50, 60)).toBe(8);
    expect(weekOfDay(77, 90)).toBe(11);
    expect(weekOfDay(78, 90)).toBe(12);
  });

  it("refuses days outside the journey and lengths that are not whole days", () => {
    expect(() => weekOfDay(0, 30)).toThrow(RangeError);
    expect(() => weekOfDay(31, 30)).toThrow(RangeError);
    expect(() => weekLengths(0)).toThrow(RangeError);
    expect(() => weekLengths(30.5)).toThrow(RangeError);
  });

  it("keeps a journey shorter than a week in one week", () => {
    expect(weekLengths(5)).toEqual([5]);
  });
});
