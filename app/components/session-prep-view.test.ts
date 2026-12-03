import { describe, expect, it } from "vitest";
import { lockedDayNote, prepBack, takesKeepLine } from "./session-prep-view";

describe("Prep's words", () => {
  it("tells a Rewrite that the day's takes keep their script", () => {
    expect(takesKeepLine(0)).toBeNull();
    expect(takesKeepLine(1)).toBe("Your take keeps the script it was recorded with.");
    expect(takesKeepLine(2)).toBe("Your 2 takes keep the script they were recorded with.");
  });

  it("says when a Free day opens: at midnight, or after the day before it", () => {
    expect(lockedDayNote(10, "midnight")).toBe("On Free, Day 10 opens at midnight. Pro opens every day of your journey.");
    expect(lockedDayNote(12, "locked")).toBe("On Free, Day 12 opens the day after you record Day 11. Pro opens every day of your journey.");
    expect(lockedDayNote(1, "locked")).toBe("Pro opens every day of your journey.");
  });

  it("goes back to Today from an open or recorded day, and to the journey from a day ahead", () => {
    expect(prepBack("today", "j1")).toEqual({ href: "/today", label: "Today" });
    expect(prepBack("done", "j1")).toEqual({ href: "/today", label: "Today" });
    expect(prepBack("midnight", "j1")).toEqual({ href: "/journeys/j1", label: "Journey" });
    expect(prepBack("locked", "j1")).toEqual({ href: "/journeys/j1", label: "Journey" });
  });
});
