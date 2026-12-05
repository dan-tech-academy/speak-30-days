import { describe, expect, it } from "vitest";
import { inReminderWindow, localHour, reminderDecision, reminderStopped, type ReminderCandidate, type ReminderJourney } from "./reminders";

const now = new Date("2025-02-01T10:00:00.000Z");

function journey(overrides: Partial<ReminderJourney> = {}, recorded: string[] = []): ReminderJourney {
  const days = overrides.days ?? 30;
  return {
    id: "journey-1",
    name: "Explain code on camera",
    start_date: "2025-01-01",
    days,
    day_rows: Array.from({ length: days }, (_, index) => ({
      day_number: index + 1,
      title: `Practice ${index + 1}`,
      completed_local_date: recorded[index] ?? null,
    })),
    ...overrides,
  };
}

/** A journey with only these days recorded, by day number, as when Pro records days ahead. */
function recordedOn(dates: Record<number, string>): ReminderJourney {
  const base = journey();
  return { ...base, day_rows: base.day_rows.map((day) => ({ ...day, completed_local_date: dates[day.day_number] ?? null })) };
}

/** Days 1 to 8 recorded on the eight dates before `last`, then `extra` days on their own dates. */
function eightThen(last: string, extra: Record<number, string>): ReminderJourney {
  const dates: Record<number, string> = {};
  for (let day = 1; day <= 8; day += 1) dates[day] = new Date(Date.parse(`${last}T00:00:00Z`) - (9 - day) * 86_400_000).toISOString().slice(0, 10);
  return recordedOn({ ...dates, ...extra });
}

function candidate(overrides: Partial<ReminderCandidate> = {}): ReminderCandidate {
  return {
    timezone: "UTC",
    reminder_hour: 10,
    reminder_last_sent_date: null,
    journeys: [journey()],
    ...overrides,
  };
}

describe("reminderDecision", () => {
  it("does not send at the wrong hour", () => {
    expect(reminderDecision(candidate({ reminder_hour: 13 }), now)).toEqual({ send: false });
  });

  it("does not send twice on the same local date", () => {
    expect(reminderDecision(candidate({ reminder_last_sent_date: "2025-02-01" }), now)).toEqual({ send: false });
  });

  it("does not send while no journey is running", () => {
    expect(reminderDecision(candidate({ journeys: [] }), now)).toEqual({ send: false });
  });

  it("does not send after the only journey was recorded today", () => {
    expect(reminderDecision(candidate({ journeys: [journey({}, ["2025-02-01"])] }), now)).toEqual({ send: false });
  });

  it("does not send before a journey starts", () => {
    expect(reminderDecision(candidate({ journeys: [journey({ start_date: "2025-02-02" })] }), now)).toEqual({ send: false });
  });

  it("does not send once every day is recorded", () => {
    const recorded = Array.from({ length: 30 }, (_, index) => `2025-01-${String(index + 1).padStart(2, "0")}`);
    expect(reminderDecision(candidate({ journeys: [journey({}, recorded)] }), now)).toEqual({ send: false });
  });

  it("lists the waiting day of a single journey", () => {
    expect(reminderDecision(candidate(), now)).toEqual({
      send: true,
      local_date: "2025-02-01",
      waiting: [{ journey_id: "journey-1", name: "Explain code on camera", day_number: 1, day_title: "Practice 1" }],
    });
  });

  it("lists every waiting journey in the order they were started", () => {
    const first = journey({}, ["2025-01-27", "2025-01-28", "2025-01-29", "2025-01-30", "2025-01-31"]);
    const second = journey({ id: "journey-2", name: "Pitch my side project", days: 60 }, ["2025-01-29", "2025-01-30", "2025-01-31"]);
    expect(reminderDecision(candidate({ journeys: [first, second] }), now)).toEqual({
      send: true,
      local_date: "2025-02-01",
      waiting: [
        { journey_id: "journey-1", name: "Explain code on camera", day_number: 6, day_title: "Practice 6" },
        { journey_id: "journey-2", name: "Pitch my side project", day_number: 4, day_title: "Practice 4" },
      ],
    });
  });

  it("leaves out a journey recorded today and still reminds about the others", () => {
    const recordedToday = journey({}, ["2025-01-31", "2025-02-01"]);
    const waiting = journey({ id: "journey-2", name: "Pitch my side project" }, ["2025-01-31"]);
    const decision = reminderDecision(candidate({ journeys: [recordedToday, waiting] }), now);
    expect(decision).toEqual({
      send: true,
      local_date: "2025-02-01",
      waiting: [{ journey_id: "journey-2", name: "Pitch my side project", day_number: 2, day_title: "Practice 2" }],
    });
  });

  it("does not send on the date a day was recorded ahead", () => {
    const decision = reminderDecision(candidate({ journeys: [eightThen("2025-02-01", { 12: "2025-02-01" })] }), now);
    expect(decision).toEqual({ send: false });
  });

  it("names the first day not yet recorded the date after a day was recorded ahead", () => {
    const twelveAhead = eightThen("2025-01-31", { 12: "2025-01-31" });
    const tenAhead = eightThen("2025-01-31", { 10: "2025-01-31" });
    for (const ahead of [twelveAhead, tenAhead]) {
      expect(reminderDecision(candidate({ journeys: [ahead] }), now)).toEqual({
        send: true,
        local_date: "2025-02-01",
        waiting: [{ journey_id: "journey-1", name: "Explain code on camera", day_number: 9, day_title: "Practice 9" }],
      });
    }
  });

  it("reminds about a day that was missed for several dates", () => {
    const decision = reminderDecision(candidate({ journeys: [journey({}, ["2025-01-02", "2025-01-03"])] }), now);
    expect(decision).toMatchObject({ send: true, waiting: [{ day_number: 3 }] });
  });

  it("uses the user's local date and hour when they differ from UTC", () => {
    const localMorning = new Date("2025-01-01T23:30:00.000Z");
    expect(localHour(localMorning, "Asia/Ho_Chi_Minh")).toBe(6);
    expect(reminderDecision(candidate({
      timezone: "Asia/Ho_Chi_Minh",
      reminder_hour: 6,
      journeys: [journey({ start_date: "2025-01-02" })],
    }), localMorning)).toMatchObject({ send: true, local_date: "2025-01-02", waiting: [{ day_number: 1 }] });
  });
});

describe("reminderStopped", () => {
  it("lets the reminder out on seven dates, across the end of a month and a year", () => {
    expect(reminderStopped("2026-12-28", "2026-12-28")).toBe(false);
    expect(reminderStopped("2026-12-28", "2027-01-03")).toBe(false);
    expect(reminderStopped("2026-12-28", "2027-01-04")).toBe(true);
  });
});

describe("inReminderWindow", () => {
  it("includes the reminder hour and the following two hours", () => {
    expect(inReminderWindow(19, 19)).toBe(true);
    expect(inReminderWindow(21, 19)).toBe(true);
    expect(inReminderWindow(22, 19)).toBe(false);
  });

  it("does not wrap the catch-up window past midnight", () => {
    expect(inReminderWindow(22, 22)).toBe(true);
    expect(inReminderWindow(23, 22)).toBe(true);
    expect(inReminderWindow(0, 22)).toBe(false);
    expect(inReminderWindow(23, 23)).toBe(true);
    expect(inReminderWindow(0, 23)).toBe(false);
  });
});

describe("reminderDecision catch-up window", () => {
  it("sends for a fractional-offset timezone during the catch-up window", () => {
    const at = new Date("2027-01-10T13:45:00.000Z");
    expect(localHour(at, "Asia/Kolkata")).toBe(19);
    expect(reminderDecision(candidate({
      timezone: "Asia/Kolkata",
      reminder_hour: 19,
      journeys: [journey({ start_date: "2027-01-01" })],
    }), at)).toMatchObject({ send: true, local_date: "2027-01-10", waiting: [{ day_number: 1 }] });
  });

  it("sends at 03:15 local after the 02:00 hour is skipped by DST", () => {
    const at = new Date("2027-03-14T07:15:00.000Z");
    expect(localHour(at, "America/New_York")).toBe(3);
    expect(reminderDecision(candidate({
      timezone: "America/New_York",
      reminder_hour: 2,
      journeys: [journey({ start_date: "2027-03-14" })],
    }), at)).toMatchObject({ send: true, local_date: "2027-03-14", waiting: [{ day_number: 1 }] });
  });
});
