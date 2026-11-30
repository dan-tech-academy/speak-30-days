import { describe, expect, it } from "vitest";
import { feedbackSchema, journeyCreateSchema, journeyRenameSchema, personaUpdateSchema, selfRatingSchema } from "./schemas";

const journey = { goals: ["personal_brand"], days: 30, take_seconds: 90, language: "en", focus: "Explaining code on camera." };

describe("journey requests", () => {
  it("accepts the options of the setup screen and defaults the language and focus", () => {
    expect(journeyCreateSchema.parse(journey)).toEqual(journey);
    expect(journeyCreateSchema.parse({ goals: ["speak_up_in_meetings"], days: 60, take_seconds: 60 })).toEqual({
      goals: ["speak_up_in_meetings"], days: 60, take_seconds: 60, language: "en", focus: "",
    });
    expect(journeyCreateSchema.safeParse({ ...journey, days: 90, take_seconds: 120, reminder_enabled: true, reminder_hour: 20, timezone: "Asia/Ho_Chi_Minh" }).success).toBe(true);
  });

  it("refuses other lengths, unknown or repeated goals, no goal and unknown fields", () => {
    expect(journeyCreateSchema.safeParse({ ...journey, days: 45 }).success).toBe(false);
    expect(journeyCreateSchema.safeParse({ ...journey, take_seconds: 30 }).success).toBe(false);
    expect(journeyCreateSchema.safeParse({ ...journey, goals: [] }).success).toBe(false);
    expect(journeyCreateSchema.safeParse({ ...journey, goals: ["fame"] }).success).toBe(false);
    expect(journeyCreateSchema.safeParse({ ...journey, goals: ["personal_brand", "personal_brand"] }).success).toBe(false);
    expect(journeyCreateSchema.safeParse({ ...journey, reminder_hour: 24 }).success).toBe(false);
    expect(journeyCreateSchema.safeParse({ ...journey, focus: "x".repeat(501) }).success).toBe(false);
    expect(journeyCreateSchema.safeParse({ ...journey, status: "finished" }).success).toBe(false);
  });

  it("renames a journey to a trimmed, non-empty name", () => {
    expect(journeyRenameSchema.parse({ name: "  Explain code on camera " })).toEqual({ name: "Explain code on camera" });
    expect(journeyRenameSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(journeyRenameSchema.safeParse({ name: "x".repeat(81) }).success).toBe(false);
  });
});

describe("speaker profile changes", () => {
  it("takes any of the name, work, audience and goals, trimmed", () => {
    expect(personaUpdateSchema.parse({ display_name: "  Daniel " })).toEqual({ display_name: "Daniel" });
    expect(personaUpdateSchema.parse({
      display_name: "Dan", profession: "Software engineer", audience: "Developers who build in public", goals: [" Personal brand, tech videos "],
    })).toEqual({
      display_name: "Dan", profession: "Software engineer", audience: "Developers who build in public", goals: ["Personal brand, tech videos"],
    });
  });

  it("refuses an empty change, empty or overlong values and fields Me does not edit", () => {
    expect(personaUpdateSchema.safeParse({}).success).toBe(false);
    expect(personaUpdateSchema.safeParse(null).success).toBe(false);
    expect(personaUpdateSchema.safeParse({ display_name: "   " }).success).toBe(false);
    expect(personaUpdateSchema.safeParse({ display_name: "x".repeat(81) }).success).toBe(false);
    expect(personaUpdateSchema.safeParse({ audience: "x".repeat(301) }).success).toBe(false);
    expect(personaUpdateSchema.safeParse({ goals: [] }).success).toBe(false);
    expect(personaUpdateSchema.safeParse({ goals: [""] }).success).toBe(false);
    expect(personaUpdateSchema.safeParse({ goals: "Personal brand" }).success).toBe(false);
    expect(personaUpdateSchema.safeParse({ display_name: "Dan", stories: [] }).success).toBe(false);
  });
});

describe("self-rating", () => {
  it("takes confidence 1 to 5 and fluency and eye contact 1 to 3", () => {
    expect(selfRatingSchema.safeParse({ confidence: 3, fluency: 2, eye_contact: 3 }).success).toBe(true);
    expect(selfRatingSchema.safeParse({ confidence: 6, fluency: 2, eye_contact: 3 }).success).toBe(false);
    expect(selfRatingSchema.safeParse({ confidence: 3, fluency: 4, eye_contact: 3 }).success).toBe(false);
    expect(selfRatingSchema.safeParse({ confidence: 3, fluency: 2, eye_contact: 0 }).success).toBe(false);
    expect(selfRatingSchema.safeParse({ confidence: 2.5, fluency: 2, eye_contact: 3 }).success).toBe(false);
    expect(selfRatingSchema.safeParse({ confidence: 3, fluency: 2 }).success).toBe(false);
  });
});

describe("coach output", () => {
  it("needs the moment labels", () => {
    const coach = { summary: "s", strengths: ["a", "b"], improvements: Array(3).fill({ title: "t", detail: "d", drill: "r" }), next_focus: "n" };
    expect(feedbackSchema.safeParse({ ...coach, moments: ["“um” before “forty”"] }).success).toBe(true);
    expect(feedbackSchema.safeParse(coach).success).toBe(false);
  });
});
