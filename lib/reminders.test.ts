import { describe, expect, it } from "vitest";
import { localHour, reminderDecision, type ReminderCandidate } from "./reminders";

const now = new Date("2025-02-01T10:00:00.000Z");

function days(): Array<{ day_number: number; title: string; completed_local_date: string | null }> {
  return Array.from({ length: 30 }, (_, index) => ({
    day_number: index + 1,
    title: `Practice ${index + 1}`,
    completed_local_date: null,
  }));
}

function candidate(overrides: Partial<ReminderCandidate> = {}): ReminderCandidate {
  return {
    timezone: "UTC",
    reminder_hour: 10,
    reminder_last_sent_date: null,
    plan_start_date: "2025-01-01",
    days: days(),
    ...overrides,
  };
}

describe("reminderDecision", () => {
  it("does not send at the wrong hour", () => {
    expect(reminderDecision(candidate({ reminder_hour: 11 }), now)).toEqual({ send: false });
  });

  it("does not send twice on the same local date", () => {
    expect(reminderDecision(candidate({ reminder_last_sent_date: "2025-02-01" }), now))
      .toEqual({ send: false });
  });

  it("does not send after practicing today", () => {
    const planDays = days();
    planDays[0].completed_local_date = "2025-02-01";
    expect(reminderDecision(candidate({ days: planDays }), now)).toEqual({ send: false });
  });

  it("does not send before the plan starts", () => {
    expect(reminderDecision(candidate({ plan_start_date: "2025-02-02" }), now))
      .toEqual({ send: false });
  });

  it("does not send after all 30 days are complete", () => {
    const planDays = days();
    planDays.forEach((day, index) => {
      day.completed_local_date = `2025-01-${String(index + 1).padStart(2, "0")}`;
    });
    expect(reminderDecision(candidate({ days: planDays }), now)).toEqual({ send: false });
  });

  it("sends a daily reminder for day one with no streak", () => {
    expect(reminderDecision(candidate(), now)).toEqual({
      send: true,
      kind: "daily",
      local_date: "2025-02-01",
      day_number: 1,
      day_title: "Practice 1",
      streak: 0,
    });
  });

  it("warns about a five-day streak at risk when day six is available", () => {
    const planDays = days();
    for (let index = 0; index < 5; index += 1) {
      planDays[index].completed_local_date = `2025-01-${String(27 + index).padStart(2, "0")}`;
    }

    expect(reminderDecision(candidate({ days: planDays }), now)).toEqual({
      send: true,
      kind: "streak_risk",
      local_date: "2025-02-01",
      day_number: 6,
      day_title: "Practice 6",
      streak: 5,
    });
  });

  it("sends a daily reminder when the streak ended two days ago", () => {
    const planDays = days();
    for (let index = 0; index < 5; index += 1) {
      planDays[index].completed_local_date = `2025-01-${String(26 + index).padStart(2, "0")}`;
    }

    const decision = reminderDecision(candidate({ days: planDays }), now);
    expect(decision).toMatchObject({ send: true, kind: "daily", day_number: 6, streak: 0 });
  });

  it("uses the user's local date and hour when they differ from UTC", () => {
    const localMorning = new Date("2025-01-01T23:30:00.000Z");
    expect(localHour(localMorning, "Asia/Ho_Chi_Minh")).toBe(6);
    expect(reminderDecision(candidate({
      timezone: "Asia/Ho_Chi_Minh",
      reminder_hour: 6,
      plan_start_date: "2025-01-02",
    }), localMorning)).toMatchObject({
      send: true,
      kind: "daily",
      local_date: "2025-01-02",
      day_number: 1,
    });
  });
});
