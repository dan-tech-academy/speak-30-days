import { describe, expect, it } from "vitest";
import { countable } from "./motion";

describe("countable", () => {
  it("counts a whole number of two or more", () => {
    const count = countable("12");
    expect(count?.to).toBe(12);
    expect(count?.write(0)).toBe("0");
    expect(count?.write(6.6)).toBe("7");
    expect(countable("1")).toBeNull();
  });

  it("keeps a figure's spaces, decimals and percent sign while it counts", () => {
    expect(countable("152 ")?.write(80)).toBe("80 ");
    expect(countable("2.3")?.to).toBe(2.3);
    expect(countable("2.3")?.write(1.04)).toBe("1.0");
    expect(countable("96%")?.write(48.4)).toBe("48%");
    expect(countable("0.0")).toBeNull();
  });

  it("counts a length in minutes and seconds", () => {
    const count = countable("01:31");
    expect(count?.to).toBe(91);
    expect(count?.write(0)).toBe("00:00");
    expect(count?.write(65.4)).toBe("01:05");
    expect(countable("1:31")?.write(5)).toBe("0:05");
    expect(countable("00:01")).toBeNull();
  });

  it("leaves any other text alone", () => {
    for (const text of ["–", "2,499,000₫", "8:00 PM", "$9.99", "99.000", "Day 8", ":", "1:75"]) {
      expect(countable(text)).toBeNull();
    }
  });
});
