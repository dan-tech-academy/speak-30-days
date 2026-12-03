import { describe, expect, it } from "vitest";
import type { TodayJourney } from "../../lib/journeys";
import {
  dayLine,
  doneLine,
  doneTitle,
  greeting,
  opensLine,
  recordLabel,
  recordNowLabel,
  reminderTime,
  reminderTimeLabel,
  scriptPrefetches,
  todayLayout,
  todayTakeHref,
} from "./today-view";
import { deleteNoteParts, newJourneyHref, prepHref } from "./journeys-text";

const FIVE_H_TWELVE_MIN = (5 * 60 + 12) * 60_000;

const explainWaiting: TodayJourney = {
  id: "explain",
  name: "Explain code on camera",
  days: 30,
  takes: 12,
  state: "waiting",
  day_number: 9,
  day_title: "The demo that broke in front of 40 developers",
};
const explainDone: TodayJourney = {
  id: "explain",
  name: "Explain code on camera",
  days: 30,
  takes: 13,
  state: "done",
  day_number: 9,
  take_id: "take-9-1",
  next_day_number: 10,
  opens_in_ms: FIVE_H_TWELVE_MIN,
};
const pitchWaiting: TodayJourney = {
  id: "pitch",
  name: "Pitch my side project",
  days: 60,
  takes: 3,
  state: "waiting",
  day_number: 4,
  day_title: "The problem, in one sentence",
};
const pitchOpens: TodayJourney = {
  id: "pitch",
  name: "Pitch my side project",
  days: 60,
  takes: 0,
  state: "opens",
  next_day_number: 1,
  opens_in_ms: 12 * 60_000,
};

describe("todayLayout", () => {
  it("renders Main and DeskToday when every journey waits, or none runs", () => {
    expect(todayLayout([explainWaiting, pitchWaiting], undefined)).toBe("today");
    expect(todayLayout([], undefined)).toBe("today");
  });

  it("keeps Main and DeskToday when a journey is done or opens later, without Done for today", () => {
    expect(todayLayout([explainDone, pitchWaiting], undefined)).toBe("today");
    expect(todayLayout([explainWaiting, pitchOpens], undefined)).toBe("today");
  });

  it("renders Done and DeskDone for the journey that was just recorded", () => {
    expect(todayLayout([explainDone, pitchWaiting], "explain")).toBe("done");
    expect(todayLayout([pitchWaiting, explainDone], "explain")).toBe("done");
  });

  it("ignores a done parameter that names no journey recorded today", () => {
    expect(todayLayout([explainDone, pitchWaiting], "pitch")).toBe("today");
    expect(todayLayout([explainWaiting, pitchWaiting], "explain")).toBe("today");
    expect(todayLayout([explainDone, pitchOpens], "pitch")).toBe("today");
    expect(todayLayout([explainDone], "someone-else")).toBe("today");
    expect(todayLayout([explainDone], "")).toBe("today");
    expect(todayLayout([], "explain")).toBe("today");
  });
});

describe("Today copy", () => {
  it("greets by the profile name, and drops only the name when there is none", () => {
    expect(greeting("Dan")).toBe("Hi, Dan");
    expect(greeting(null)).toBe("Hi");
    expect(doneTitle("Dan")).toBe("Cut. Nice work, Dan.");
    expect(doneTitle(null)).toBe("Cut. Nice work.");
  });

  it("writes the day lines of the artboards", () => {
    expect(dayLine({ days: 30, day_number: 9, day_title: "The demo that broke in front of 40 developers" }))
      .toBe("Day 9 of 30: The demo that broke in front of 40 developers");
    expect(recordLabel(4)).toBe("Record Day 4");
    expect(recordNowLabel(10)).toBe("Record Day 10 now");
    expect(doneLine(9)).toBe("Day 9 done");
    expect(opensLine(10, FIVE_H_TWELVE_MIN)).toBe("Day 10 opens in 5 h 12 min");
    expect(opensLine(1, 12 * 60_000)).toBe("Day 1 opens in 12 min");
  });

  it("shows the reminder hour on the time button and names the button with it", () => {
    expect(reminderTime(20)).toBe("8:00 PM");
    expect(reminderTimeLabel(20)).toBe("Change reminder time, now 8:00 PM");
    expect(reminderTime(0)).toBe("12:00 AM");
    expect(reminderTime(12)).toBe("12:00 PM");
    expect(reminderTimeLabel(7)).toBe("Change reminder time, now 7:00 AM");
  });

  it("states what the delete confirmation removes, in three parts", () => {
    expect(deleteNoteParts(12)).toEqual(["Its ", "12 takes", " are deleted too. This can’t be undone."]);
    expect(deleteNoteParts(1).join("")).toBe("Its 1 take is deleted too. This can’t be undone.");
    expect(deleteNoteParts(0).join("")).toBe("This can’t be undone.");
  });
});

describe("Today links", () => {
  it("starts a new journey, or opens the upgrade screen when Free already runs one", () => {
    expect(newJourneyHref(true)).toBe("/journeys/new/goal");
    expect(newJourneyHref(false)).toBe("/pro");
  });

  it("opens Prep for the day that waits", () => {
    expect(prepHref("dev-dan-explain", 9)).toBe("/journeys/dev-dan-explain/day/9/prep");
    expect(prepHref("a/b", 1)).toBe("/journeys/a%2Fb/day/1/prep");
  });

  it("opens today's take, or the day when the take is gone", () => {
    expect(todayTakeHref("explain", 9, "take-9-1")).toBe("/journeys/explain/day/9/take/take-9-1");
    expect(todayTakeHref("explain", 9, null)).toBe("/journeys/explain/day/9");
  });
});

describe("scriptPrefetches", () => {
  it("asks for the open day of a waiting journey and the next day of a done one", () => {
    expect(scriptPrefetches([explainDone, pitchWaiting])).toEqual([
      { journeyId: "explain", dayNumber: 10 },
      { journeyId: "pitch", dayNumber: 4 },
    ]);
  });

  it("asks for nothing that the server would not write yet", () => {
    expect(scriptPrefetches([pitchOpens])).toEqual([]);
    expect(scriptPrefetches([{ ...explainDone, day_number: 30, next_day_number: 30 }])).toEqual([]);
    expect(scriptPrefetches([])).toEqual([]);
  });
});
