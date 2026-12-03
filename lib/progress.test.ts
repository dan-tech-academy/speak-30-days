import { describe, expect, it } from "vitest";
import { addDays, canRecordDay, dateInTimezone, dayStates, getDayAvailability, type Completion } from "./progress";
import { isWithinStorageQuota, journeyOutlineSchema, personaSchema, recordingCreateSchema } from "./schemas";
import { scriptLengthHint } from "./prompts";

const persona = {
  display_name: "Dan",
  detected_language: "en",
  profession: "Software engineer",
  current_work: "Building developer tools",
  expertise: ["Software engineering"],
  goals: ["Personal brand"],
  audience: "Developers",
  stories: ["A demo that broke"],
  opinions: ["Ship early"],
  interests: ["Building in public"],
  communication_style: "Calm",
  speaking_improvements: ["Pacing"],
};

function outline(days: number, weeks: number) {
  return {
    name: "Explain code on camera",
    weeks: Array.from({ length: weeks }, (_, index) => ({ title: `Week title ${index + 1}` })),
    days: Array.from({ length: days }, (_, index) => ({ day_number: index + 1, title: `Day ${index + 1}`, goal: `Skill ${index + 1}` })),
  };
}

/** Days 1 to `recorded` recorded on consecutive dates from `start`. */
function recordedFrom(start: string, recorded: number): Completion[] {
  return Array.from({ length: recorded }, (_, index) => ({ day_number: index + 1, completed_local_date: addDays(start, index) }));
}

describe("day availability", () => {
  it("uses the user's local date across timezone boundaries", () => {
    const instant = new Date("2025-01-01T01:00:00Z");
    expect(dateInTimezone(instant, "America/Los_Angeles")).toBe("2024-12-31");
    expect(dateInTimezone(instant, "Asia/Ho_Chi_Minh")).toBe("2025-01-01");
  });

  it("unlocks day one from the journey's start and day two only after a later local day", () => {
    expect(getDayAvailability(1, "2025-03-10", [], "2025-03-09", 30)).toBe("locked");
    expect(getDayAvailability(1, "2025-03-10", [], "2025-03-10", 30)).toBe("available");
    const completed: Completion[] = [{ day_number: 1, completed_local_date: "2025-03-10" }];
    expect(getDayAvailability(2, "2025-03-10", completed, "2025-03-10", 30)).toBe("locked");
    expect(getDayAvailability(2, "2025-03-10", completed, "2025-03-11", 30)).toBe("available");
  });

  it("lets a missed day wait instead of skipping it", () => {
    const completed = recordedFrom("2025-03-10", 3);
    expect(getDayAvailability(4, "2025-03-10", completed, "2025-03-20", 30)).toBe("available");
    expect(getDayAvailability(5, "2025-03-10", completed, "2025-03-20", 30)).toBe("locked");
  });

  it("keeps a recorded day open for more takes", () => {
    const completed = [{ day_number: 30, completed_local_date: "2025-04-10" }];
    expect(getDayAvailability(30, "2025-03-12", completed, "2025-04-10", 30)).toBe("completed");
  });

  it("bounds the days by the journey's length", () => {
    const sixty = recordedFrom("2025-01-01", 59);
    expect(getDayAvailability(60, "2025-01-01", sixty, "2025-03-15", 60)).toBe("available");
    expect(getDayAvailability(61, "2025-01-01", recordedFrom("2025-01-01", 60), "2025-03-15", 60)).toBe("locked");
    expect(getDayAvailability(90, "2025-01-01", recordedFrom("2025-01-01", 89), "2025-05-01", 90)).toBe("available");
    expect(getDayAvailability(31, "2025-01-01", recordedFrom("2025-01-01", 30), "2025-03-01", 30)).toBe("locked");
  });
});

describe("day states of a journey's plan", () => {
  it("shows the design's moment: eight days recorded, day 9 today, day 10 at midnight, the rest locked", () => {
    const states = dayStates("2026-11-21", recordedFrom("2026-11-21", 8), "2026-11-29", 30);
    expect(states.slice(0, 8)).toEqual(Array(8).fill("done"));
    expect(states[8]).toBe("today");
    expect(states[9]).toBe("midnight");
    expect(states.slice(10)).toEqual(Array(20).fill("locked"));
  });

  it("opens the next day at midnight once today's day is recorded", () => {
    const states = dayStates("2026-11-21", recordedFrom("2026-11-21", 9), "2026-11-29", 30);
    expect(states[8]).toBe("done");
    expect(states[9]).toBe("midnight");
    expect(states[10]).toBe("locked");
    expect(states).not.toContain("today");
  });

  it("starts a new journey on day 1 today", () => {
    const states = dayStates("2026-11-29", [], "2026-11-29", 30);
    expect(states[0]).toBe("today");
    expect(states[1]).toBe("midnight");
    expect(states[2]).toBe("locked");
  });

  it("marks every day done when the journey is finished", () => {
    expect(dayStates("2026-10-31", recordedFrom("2026-10-31", 30), "2026-11-29", 30)).toEqual(Array(30).fill("done"));
  });

  it("waits on a day that was missed for several dates", () => {
    const states = dayStates("2026-11-01", recordedFrom("2026-11-01", 3), "2026-11-29", 60);
    expect(states[3]).toBe("today");
    expect(states[4]).toBe("midnight");
    expect(states).toHaveLength(60);
  });
});

describe("days recorded out of order on Pro", () => {
  // Days 1 to 8 recorded from Saturday 21 November to Saturday 28 November, then Day 12 ahead on Monday.
  const START = "2026-11-21";
  const MONDAY = "2026-11-30";
  const TUESDAY = "2026-12-01";
  const WEDNESDAY = "2026-12-02";
  const ahead: Completion[] = [...recordedFrom(START, 8), { day_number: 12, completed_local_date: MONDAY }];

  it("counts a day recorded ahead as that date's practice", () => {
    expect(getDayAvailability(9, START, ahead, MONDAY, 30)).toBe("locked");
    expect(getDayAvailability(12, START, ahead, MONDAY, 30)).toBe("completed");
    expect(getDayAvailability(13, START, ahead, MONDAY, 30)).toBe("locked");
    expect(dayStates(START, ahead, MONDAY, 30).slice(8, 13)).toEqual(["midnight", "locked", "locked", "done", "locked"]);
  });

  it("opens the first day not yet recorded the date after, not the day after the one recorded ahead", () => {
    expect(getDayAvailability(9, START, ahead, TUESDAY, 30)).toBe("available");
    expect(getDayAvailability(13, START, ahead, TUESDAY, 30)).toBe("locked");
    expect(dayStates(START, ahead, TUESDAY, 30).slice(8, 13)).toEqual(["today", "midnight", "locked", "done", "locked"]);
  });

  it("goes on in order once the missed day is recorded", () => {
    const caughtUp = [...ahead, { day_number: 9, completed_local_date: TUESDAY }];
    expect(getDayAvailability(10, START, caughtUp, TUESDAY, 30)).toBe("locked");
    expect(getDayAvailability(10, START, caughtUp, WEDNESDAY, 30)).toBe("available");
    expect(getDayAvailability(13, START, caughtUp, WEDNESDAY, 30)).toBe("locked");
  });

  it("puts midnight on the next day not yet recorded, past a day recorded ahead", () => {
    const tenAhead = [...recordedFrom(START, 8), { day_number: 10, completed_local_date: MONDAY }];
    expect(dayStates(START, tenAhead, TUESDAY, 30).slice(8, 12)).toEqual(["today", "done", "midnight", "locked"]);
  });
});

describe("who may record a day", () => {
  it("lets Pro record any day, and Free the open day and the recorded ones", () => {
    for (const availability of ["locked", "available", "completed"] as const) expect(canRecordDay(availability, true)).toBe(true);
    expect(canRecordDay("available", false)).toBe(true);
    expect(canRecordDay("completed", false)).toBe(true);
    expect(canRecordDay("locked", false)).toBe(false);
  });
});

describe("validation and quotas", () => {
  it("accepts a valid persona", () => {
    expect(personaSchema.safeParse(persona).success).toBe(true);
  });

  it("sizes the journey outline to its days and weeks", () => {
    expect(journeyOutlineSchema(30).safeParse(outline(30, 4)).success).toBe(true);
    expect(journeyOutlineSchema(60).safeParse(outline(60, 8)).success).toBe(true);
    expect(journeyOutlineSchema(90).safeParse(outline(90, 12)).success).toBe(true);
    expect(journeyOutlineSchema(30).safeParse(outline(29, 4)).success).toBe(false);
    expect(journeyOutlineSchema(30).safeParse(outline(30, 5)).success).toBe(false);
    expect(journeyOutlineSchema(60).safeParse(outline(60, 9)).success).toBe(false);
  });

  it("rejects days out of order and an empty name", () => {
    const wrong = outline(30, 4);
    wrong.days[4] = { ...wrong.days[4], day_number: 8 };
    expect(journeyOutlineSchema(30).safeParse(wrong).success).toBe(false);
    expect(journeyOutlineSchema(30).safeParse({ ...outline(30, 4), name: "  " }).success).toBe(false);
  });

  it("prevents storage over quota", () => {
    expect(isWithinStorageQuota(80, 100, 20)).toBe(true);
    expect(isWithinStorageQuota(81, 100, 20)).toBe(false);
    expect(isWithinStorageQuota(1, 100, -1)).toBe(false);
  });

  it("accepts Chrome and Safari recording MIME types and rejects mismatched or unsafe types", () => {
    const base = { day_number: 1, kind: "video", size_bytes: 1024 };
    expect(recordingCreateSchema.safeParse({ ...base, mime_type: "video/webm;codecs=vp8,opus" }).success).toBe(true);
    expect(recordingCreateSchema.safeParse({ ...base, mime_type: "video/webm;codecs=vp9,opus" }).success).toBe(true);
    expect(recordingCreateSchema.safeParse({ ...base, mime_type: 'video/mp4; codecs="avc1.42E01E, mp4a.40.2"' }).success).toBe(true);
    expect(recordingCreateSchema.safeParse({ ...base, mime_type: "image/png" }).success).toBe(false);
    expect(recordingCreateSchema.safeParse({ ...base, kind: "audio", mime_type: "video/webm" }).success).toBe(false);
    expect(recordingCreateSchema.safeParse({ ...base, mime_type: "text/html" }).success).toBe(false);
    expect(recordingCreateSchema.safeParse({ ...base, mime_type: `video/mp4;${"x".repeat(160)}` }).success).toBe(false);
  });

  it("names the journey of a take and allows days up to 90", () => {
    const take = { plan_id: "journey-1", day_number: 90, kind: "audio", mime_type: "audio/webm", size_bytes: 1024 };
    expect(recordingCreateSchema.safeParse(take).success).toBe(true);
    expect(recordingCreateSchema.safeParse({ ...take, day_number: 91 }).success).toBe(false);
    expect(recordingCreateSchema.safeParse({ ...take, plan_id: "" }).success).toBe(false);
  });

  it("returns script-length guidance sized to each language's natural pace", () => {
    expect(scriptLengthHint("en")).toBe("200-230 words");
    expect(scriptLengthHint("vi")).toContain("235-270 Vietnamese syllables");
    expect(scriptLengthHint("zh-CN")).toContain("240-275 characters");
    expect(scriptLengthHint("ja")).toContain("350-400 characters");
    expect(scriptLengthHint("ko")).toContain("320-370 characters");
    expect(scriptLengthHint("th")).toContain("490-565 characters");
    expect(scriptLengthHint("de")).toBe("150-175 words");
    expect(scriptLengthHint("xx")).toBe("170-200 words");
  });

  it("scales the script length with the take length", () => {
    expect(scriptLengthHint("en", 60)).toBe("133-153 words");
    expect(scriptLengthHint("en", 120)).toBe("267-307 words");
  });
});
