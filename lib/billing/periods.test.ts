import { describe, expect, it } from "vitest";
import { addMonths, sepayProUntil } from "./periods";

const utc = (value: string) => Date.parse(value);

describe("billing periods", () => {
  it("adds calendar months in UTC and clamps month-end overflow", () => {
    expect(new Date(addMonths(utc("2027-01-31T12:34:56.789Z"), 1)).toISOString())
      .toBe("2027-02-28T12:34:56.789Z");
    expect(new Date(addMonths(utc("2028-01-31T12:34:56.789Z"), 1)).toISOString())
      .toBe("2028-02-29T12:34:56.789Z");
  });

  it("stacks from an unexpired SePay period", () => {
    expect(new Date(sepayProUntil(
      utc("2027-01-10T00:00:00Z"),
      utc("2027-01-31T00:00:00Z"),
      null,
      1,
    )).toISOString()).toBe("2027-02-28T00:00:00.000Z");
  });

  it("stacks on top of an active Polar period", () => {
    expect(new Date(sepayProUntil(
      utc("2027-01-10T00:00:00Z"),
      null,
      utc("2027-02-01T00:00:00Z"),
      1,
    )).toISOString()).toBe("2027-03-01T00:00:00.000Z");
  });
});
