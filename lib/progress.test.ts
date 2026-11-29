import { describe, expect, it } from "vitest";
import { dateInTimezone, getCurrentStreak, getDayAvailability, type Completion } from "./progress";
import { isWithinStorageQuota, planOutlineSchema, personaSchema, recordingCreateSchema } from "./schemas";
import { scriptLengthHint } from "./prompts";

const days = Array.from({ length: 30 }, (_, index) => ({
  day_number: index + 1,
  title: `Day ${index + 1}`,
  goal: `Practice goal ${index + 1}`,
}));

const persona = {
  display_name: "Mai",
  detected_language: "vi",
  profession: "Teacher",
  current_work: "Teaching",
  expertise: ["Education"],
  goals: ["Speak clearly"],
  audience: "Students",
  stories: ["A first class"],
  opinions: ["Practice matters"],
  interests: ["Books"],
  communication_style: "Warm",
  speaking_improvements: ["Pacing"],
};

describe("progress calendar rules", () => {
  it("uses the user's local date across timezone boundaries", () => {
    const instant = new Date("2025-01-01T01:00:00Z");
    expect(dateInTimezone(instant, "America/Los_Angeles")).toBe("2024-12-31");
    expect(dateInTimezone(instant, "Asia/Ho_Chi_Minh")).toBe("2025-01-01");
  });

  it("unlocks day one from its plan start and day two only after a later local day", () => {
    expect(getDayAvailability(1, "2025-03-10", [], "2025-03-09")).toBe("locked");
    expect(getDayAvailability(1, "2025-03-10", [], "2025-03-10")).toBe("available");
    const completed: Completion[] = [{ day_number: 1, completed_local_date: "2025-03-10" }];
    expect(getDayAvailability(2, "2025-03-10", completed, "2025-03-10")).toBe("locked");
    expect(getDayAvailability(2, "2025-03-10", completed, "2025-03-11")).toBe("available");
  });

  it("keeps completed day 30 re-recordable", () => {
    const completed = [{ day_number: 30, completed_local_date: "2025-04-10" }];
    expect(getDayAvailability(30, "2025-03-12", completed, "2025-04-10")).toBe("completed");
  });

  it("counts a streak ending today or yesterday, but breaks stale and calendar-gapped chains", () => {
    const today = [
      { day_number: 4, completed_local_date: "2025-05-04" },
      { day_number: 3, completed_local_date: "2025-05-03" },
      { day_number: 2, completed_local_date: "2025-05-02" },
    ];
    expect(getCurrentStreak(today, "2025-05-04")).toBe(3);
    expect(getCurrentStreak(today, "2025-05-05")).toBe(3);
    expect(getCurrentStreak(today, "2025-05-06")).toBe(0);
    expect(getCurrentStreak([
      { day_number: 4, completed_local_date: "2025-05-04" },
      { day_number: 3, completed_local_date: "2025-05-02" },
      { day_number: 2, completed_local_date: "2025-05-01" },
    ], "2025-05-04")).toBe(1);
  });
});

describe("validation and quotas", () => {
  it("accepts a valid persona and exactly ordered 30-day plan", () => {
    expect(personaSchema.safeParse(persona).success).toBe(true);
    expect(planOutlineSchema.safeParse({ days }).success).toBe(true);
  });

  it("rejects 29 days and incorrectly ordered day numbers", () => {
    expect(planOutlineSchema.safeParse({ days: days.slice(0, 29) }).success).toBe(false);
    const wrong = days.map((day, index) => ({ ...day, day_number: index + 1 }));
    wrong[4] = { ...wrong[4], day_number: 8 };
    expect(planOutlineSchema.safeParse({ days: wrong }).success).toBe(false);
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
});
