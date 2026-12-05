import { describe, expect, it } from "vitest";
import { MAX_PERSONA_CHARS } from "./persona";
import {
  feedbackSchema, journeyCreateSchema, journeyRenameSchema, personaCreateSchema, personaSchema, personaUpdateSchema, profileRefusal, selfRatingSchema,
} from "./schemas";

const journey = { goals: ["personal_brand"], days: 30, take_seconds: 90, language: "en", focus: "Explaining code on camera." };

describe("journey requests", () => {
  it("accepts the options of the setup screen and defaults the language, the focus and the speaking style", () => {
    expect(journeyCreateSchema.parse(journey)).toEqual({ ...journey, speaking_style: [], speaking_style_other: "" });
    expect(journeyCreateSchema.parse({ goals: ["speak_up_in_meetings"], days: 60, take_seconds: 60 })).toEqual({
      goals: ["speak_up_in_meetings"], days: 60, take_seconds: 60, language: "en", focus: "", speaking_style: [], speaking_style_other: "",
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

  it("takes the speaking styles it knows once each, in the order shown, and Other on one line", () => {
    const parsed = journeyCreateSchema.parse({
      ...journey, speaking_style: ["storytelling", "calm", "friendly"], speaking_style_other: "  Warm,\nlike a podcast\r\n\r\n host \t",
    });
    expect([parsed.speaking_style, parsed.speaking_style_other]).toEqual([["friendly", "calm", "storytelling"], "Warm, like a podcast host"]);
    for (const style of ["calm", ["calm", "calm"], ["loud"], [7]]) {
      expect(journeyCreateSchema.safeParse({ ...journey, speaking_style: style }).success, JSON.stringify(style)).toBe(false);
    }
    expect(journeyCreateSchema.safeParse({ ...journey, speaking_style_other: 7 }).success).toBe(false);
  });

  it("takes a speaking style's Other of up to 500 characters, counted once it is on one line and trimmed", () => {
    for (const other of [long(500), ` ${long(500)}\n`, `${long(250)}\n\n${long(249)}`]) {
      expect(journeyCreateSchema.safeParse({ ...journey, speaking_style_other: other }).success).toBe(true);
    }
    expect(journeyCreateSchema.safeParse({ ...journey, speaking_style_other: long(501) }).success).toBe(false);
  });

  it("renames a journey to a trimmed, non-empty name", () => {
    expect(journeyRenameSchema.parse({ name: "  Explain code on camera " })).toEqual({ name: "Explain code on camera" });
    expect(journeyRenameSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(journeyRenameSchema.safeParse({ name: "x".repeat(81) }).success).toBe(false);
  });
});

/** The part and the reason the profile API names for a body `schema` refuses; null when it names none. */
function refusalOf(schema: typeof personaUpdateSchema | typeof personaCreateSchema, body: unknown) {
  const parsed = schema.safeParse(body);
  if (parsed.success) throw new Error("The body was accepted");
  return profileRefusal(parsed.error);
}

const long = (length: number) => "x".repeat(length);

describe("speaker profile changes", () => {
  it("takes any of the groups, its texts trimmed", () => {
    expect(personaUpdateSchema.parse({ display_name: "  Daniel " })).toEqual({ display_name: "Daniel" });
    expect(personaUpdateSchema.parse({
      display_name: "Dan",
      profession: " Software engineer ",
      audience: { picks: ["customers", "social_media"], other: " ", needs: " Short videos. " },
      goal: { picks: [], other: " Tech videos " },
      story: " The demo broke.\nI told the story instead. ",
      belief: "",
      improve: "",
    })).toEqual({
      display_name: "Dan",
      profession: "Software engineer",
      audience: { picks: ["customers", "social_media"], other: "", needs: "Short videos." },
      goal: { picks: [], other: "Tech videos" },
      story: "The demo broke.\nI told the story instead.",
      belief: "",
      improve: "",
    });
  });

  it("takes each text up to its limit, counted after trimming", () => {
    expect(personaUpdateSchema.safeParse({
      display_name: ` ${long(80)} `,
      profession: long(500),
      audience: { picks: [], other: long(500), needs: long(500) },
      goal: { picks: [], other: long(500) },
      story: long(500),
    }).success).toBe(true);
  });

  it("refuses an emptied name or work, naming it", () => {
    expect(refusalOf(personaUpdateSchema, { display_name: "   " })).toEqual({ field: "display_name", reason: "empty" });
    expect(refusalOf(personaUpdateSchema, { profession: "" })).toEqual({ field: "profession", reason: "empty" });
  });

  it("refuses an audience or a goal with no pick and no Other, naming the group", () => {
    expect(refusalOf(personaUpdateSchema, { audience: { picks: [], other: " ", needs: "Short videos." } })).toEqual({ field: "audience", reason: "no_pick" });
    expect(refusalOf(personaUpdateSchema, { goal: { picks: [], other: "" } })).toEqual({ field: "goal", reason: "no_pick" });
  });

  it("refuses a text over its limit, naming the part it is in", () => {
    expect(refusalOf(personaUpdateSchema, { display_name: long(81) })).toEqual({ field: "display_name", reason: "too_long" });
    expect(refusalOf(personaUpdateSchema, { profession: long(501) })).toEqual({ field: "profession", reason: "too_long" });
    expect(refusalOf(personaUpdateSchema, { audience: { picks: ["peers"], other: long(501), needs: "" } })).toEqual({ field: "audience.other", reason: "too_long" });
    expect(refusalOf(personaUpdateSchema, { audience: { picks: ["peers"], other: "", needs: long(501) } })).toEqual({ field: "audience.needs", reason: "too_long" });
    expect(refusalOf(personaUpdateSchema, { goal: { picks: ["teach"], other: long(501) } })).toEqual({ field: "goal.other", reason: "too_long" });
    for (const field of ["story", "belief", "improve"]) {
      expect(refusalOf(personaUpdateSchema, { [field]: long(501) })).toEqual({ field, reason: "too_long" });
    }
  });

  it("names the first refused part in the order the dialog shows them", () => {
    expect(refusalOf(personaUpdateSchema, { improve: long(501), goal: { picks: [], other: "" }, display_name: "" })).toEqual({ field: "display_name", reason: "empty" });
    expect(refusalOf(personaUpdateSchema, { belief: long(501), audience: { picks: [], other: "", needs: long(501) } })).toEqual({ field: "audience", reason: "no_pick" });
  });

  it("refuses a malformed body without naming a part", () => {
    for (const body of [
      {},
      null,
      "Dan",
      { display_name: 7 },
      { display_name: "Dan", stories: [] },
      // The body of Me's dialog before the groups.
      { audience: "Developers who build in public", goals: ["Personal brand"] },
      { audience: { picks: ["fans"], other: "", needs: "" } },
      { audience: { picks: ["peers", "peers"], other: "", needs: "" } },
      { audience: { picks: ["peers"], other: "" } },
      { goal: { picks: ["teach"], other: "", needs: "" } },
    ]) {
      expect(refusalOf(personaUpdateSchema, body)).toBeNull();
    }
  });
});

describe("a first speaker profile", () => {
  const persona = {
    display_name: "Dan", detected_language: "en", profession: "Software engineer", current_work: "Software engineer for 8 years.",
    expertise: [], goals: ["Personal brand"], audience: "Developers", stories: [], opinions: [], interests: [], communication_style: "",
    speaking_improvements: [],
  };
  const about = { audience: { picks: ["social_media"], other: "", needs: "Short videos." }, goal: { picks: ["personal_brand"], other: "" } };
  const body = { raw_text: "What should we call you?\nDan", persona, about };

  it("takes the text the AI read, the profile it wrote, and About's audience with the Goal step's picks", () => {
    expect(personaCreateSchema.parse(body)).toEqual(body);
  });

  it("checks the audience and the goal as a save does, naming the part as a save does", () => {
    expect(refusalOf(personaCreateSchema, { ...body, about: { ...about, audience: { picks: [], other: "", needs: "" } } })).toEqual({ field: "audience", reason: "no_pick" });
    expect(refusalOf(personaCreateSchema, { ...body, about: { ...about, goal: { picks: [], other: "" } } })).toEqual({ field: "goal", reason: "no_pick" });
    expect(refusalOf(personaCreateSchema, { ...body, about: { ...about, audience: { ...about.audience, needs: long(501) } } })).toEqual({ field: "audience.needs", reason: "too_long" });
  });

  it("refuses a text over its limit, a profile in another shape and missing or unknown parts, without naming a part", () => {
    for (const bad of [
      { ...body, raw_text: long(MAX_PERSONA_CHARS + 1) },
      { ...body, persona: { ...persona, goals: "Personal brand" } },
      // The body of the device check before the picks.
      { raw_text: body.raw_text, persona },
      { ...body, about: { ...about, story: "" } },
      { ...body, profile: persona },
    ]) {
      expect(refusalOf(personaCreateSchema, bad)).toBeNull();
    }
  });

  it("sets no maximum on the profile the AI writes", () => {
    expect(personaSchema.safeParse({ ...persona, audience: long(5000), stories: [long(5000)] }).success).toBe(true);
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
