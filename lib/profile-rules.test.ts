import { describe, expect, it } from "vitest";
import {
  EMPTY_PROFILE, derivedAudience, derivedGoals, profileChanges, profileForAi, profileLines, profileProblems, profileSummary,
  readProfile, textCount, trimProfile, type SpeakerProfile,
} from "./profile-rules";

// Dan's profile as the seed stores it, written before the picks.
const OLDER = {
  display_name: "Dan",
  detected_language: "en",
  profession: "Software engineer",
  current_work: "Software engineer for 8 years, training to become a tech influencer.",
  expertise: ["Software engineering", "Developer tools"],
  goals: ["Personal brand, tech videos"],
  audience: "Developers who build in public",
  stories: ["At his first meetup talk the demo broke in front of forty developers, and he told the story of the tool instead."],
  opinions: ["People remember what you say when the demo fails, not how smoothly it ran."],
  interests: ["Building in public", "Developer tools"],
  communication_style: "Calm and concrete, with a dry sense of humour.",
  speaking_improvements: ["Fillers before numbers", "Long pauses mid-paragraph"],
};

// A profile in the shape a save writes.
const PROFILE: SpeakerProfile = {
  name: "Dan",
  work: "Software engineer for 8 years, building a reading app for kids.",
  audience: { picks: ["social_media", "customers"], other: "", needs: "Developers who want to grow online, and parents of young readers." },
  goal: { picks: ["personal_brand", "create_content"], other: "" },
  story: "My first talk at a meetup: I froze for ten seconds.\nThe room was on my side.",
  belief: "Engineers who explain their work well get promoted faster.",
  improve: "",
};

describe("readProfile", () => {
  it("reads a profile in the shape a save writes", () => {
    expect(readProfile({
      ...OLDER,
      current_work: PROFILE.work,
      audience_picks: ["customers", "social_media"],
      audience_other: "",
      audience_needs: PROFILE.audience.needs,
      goal_picks: ["create_content", "personal_brand"],
      goal_other: "",
      stories: ["My first talk at a meetup: I froze for ten seconds.", "The room was on my side."],
      opinions: [PROFILE.belief],
      speaking_improvements: [],
    })).toEqual(PROFILE);
  });

  it("reads Dan's older profile without losing a word: the audience text as the needs, the goals as picks and Other", () => {
    expect(readProfile(OLDER, ["personal_brand", "speak_up_in_meetings"])).toEqual({
      name: "Dan",
      work: "Software engineer for 8 years, training to become a tech influencer.",
      audience: { picks: [], other: "", needs: "Developers who build in public" },
      goal: { picks: ["personal_brand", "speak_up_in_meetings"], other: "Personal brand, tech videos" },
      story: "At his first meetup talk the demo broke in front of forty developers, and he told the story of the tool instead.",
      belief: "People remember what you say when the demo fails, not how smoothly it ran.",
      improve: "Fillers before numbers\nLong pauses mid-paragraph",
    });
  });

  it("takes the work from the profession when there is no sentence of the person's own", () => {
    expect(readProfile({ ...OLDER, current_work: "  " }).work).toBe("Software engineer");
    expect(readProfile({ profession: "Teacher" }).work).toBe("Teacher");
  });

  it("falls back to the older audience text only while the needs are not stored, whatever the picks hold", () => {
    expect(readProfile({ audience: "Developers", audience_picks: [] }).audience).toEqual({ picks: [], other: "", needs: "Developers" });
    expect(readProfile({ audience: "Customers. Developers", audience_picks: ["customers"], audience_needs: "" }).audience)
      .toEqual({ picks: ["customers"], other: "", needs: "" });
  });

  it("reads an older goal that names a goal's words, in any case, as that pick, and the rest as Other", () => {
    expect(readProfile({ goals: ["build a personal brand", " Talks ", "Pitch to customers and investors", "Videos"] }, ["teach", "fame", 7]).goal)
      .toEqual({ picks: ["personal_brand", "pitch", "teach"], other: "Talks, Videos" });
  });

  it("reads the goal picks once they are stored, even none, without the older goals or the journeys", () => {
    expect(readProfile({ goals: ["Build a personal brand"], goal_picks: [], goal_other: "Talks" }, ["teach"]).goal)
      .toEqual({ picks: [], other: "Talks" });
  });

  it("keeps known picks once each, in the order they are shown", () => {
    expect(readProfile({ audience_picks: ["peers", "fans", "social_media", "peers"], goal_picks: ["teach", "fame", "pitch"] })).toMatchObject({
      audience: { picks: ["social_media", "peers"] },
      goal: { picks: ["pitch", "teach"] },
    });
  });

  it("shows a list as an item per line, each item on one line, without the blank ones", () => {
    expect(readProfile({ stories: ["  The demo broke.\n  I told the story.  ", "", "  ", 7, "Second"] }).story).toBe("The demo broke. I told the story.\nSecond");
  });

  it("reads a value of the wrong type as empty, so a profile in an unexpected shape still loads", () => {
    expect(readProfile({
      display_name: 7, current_work: null, profession: ["Engineer"], audience_picks: "social_media", audience_other: 3, audience_needs: 5,
      audience: { text: "Developers" }, goal_picks: "pitch", goals: "Personal brand", stories: "A story", opinions: [1, "  ", "Ship small."],
      speaking_improvements: {},
    })).toEqual({ ...EMPTY_PROFILE, belief: "Ship small." });
    for (const stored of [null, undefined, "Dan", 7, ["Dan"]]) expect(readProfile(stored)).toEqual(EMPTY_PROFILE);
  });
});

describe("derivedAudience", () => {
  it("writes the words of the picks and Other as a sentence, then the needs as written", () => {
    expect(derivedAudience(PROFILE.audience)).toBe("Social media viewers, Customers. Developers who want to grow online, and parents of young readers.");
    expect(derivedAudience({ picks: ["peers", "students"], other: " Parents ", needs: "Short videos" })).toBe("Students, Peers in my field, Parents. Short videos");
  });

  it("is the needs alone with no pick and no Other, and the sentence alone without needs", () => {
    expect(derivedAudience({ picks: [], other: " ", needs: " Developers who build in public " })).toBe("Developers who build in public");
    expect(derivedAudience({ picks: ["customers"], other: "", needs: "" })).toBe("Customers.");
    expect(derivedAudience({ picks: [], other: "", needs: "" })).toBe("");
  });

  it("does not add a second full stop after an Other that ends a sentence", () => {
    expect(derivedAudience({ picks: [], other: "Parents of young readers.", needs: "Calm advice." })).toBe("Parents of young readers. Calm advice.");
    expect(derivedAudience({ picks: ["customers"], other: "Who else?", needs: "" })).toBe("Customers, Who else?");
  });
});

describe("derivedGoals", () => {
  it("lists the words of the picks in the order they are shown, then Other", () => {
    expect(derivedGoals({ picks: ["teach", "personal_brand"], other: " Tech videos " })).toEqual(["Build a personal brand", "Teach and train", "Tech videos"]);
    expect(derivedGoals({ picks: ["job_interviews"], other: "" })).toEqual(["Job interviews"]);
    expect(derivedGoals({ picks: [], other: "Talks" })).toEqual(["Talks"]);
  });
});

describe("profileSummary", () => {
  it("gives Ready the work, the audience's words or else its needs, and the goal's words", () => {
    expect(profileSummary(PROFILE)).toEqual({
      work: PROFILE.work,
      audience: "Social media viewers, Customers",
      goal: "Build a personal brand, Create content",
    });
    expect(profileSummary(readProfile(OLDER, ["personal_brand"]))).toEqual({
      work: OLDER.current_work,
      audience: "Developers who build in public",
      goal: "Build a personal brand, Personal brand, tech videos",
    });
  });
});

describe("profileForAi", () => {
  it("gives the AI the stored profile without the picks and their texts, keeping the audience and goals derived from them", () => {
    const stored = {
      ...OLDER,
      audience: "Customers. Short videos.",
      goals: ["Teach and train"],
      audience_picks: ["customers"],
      audience_other: "",
      audience_needs: "Short videos.",
      goal_picks: ["teach"],
      goal_other: "",
    };
    expect(profileForAi(stored)).toEqual({ ...OLDER, audience: "Customers. Short videos.", goals: ["Teach and train"] });
    expect(profileForAi(OLDER)).toEqual(OLDER);
  });

  it("passes on anything that is not a profile as it is", () => {
    expect(profileForAi(null)).toBeNull();
    expect(profileForAi(["audience_picks"])).toEqual(["audience_picks"]);
    expect(profileForAi("Dan")).toBe("Dan");
  });
});

describe("profileLines", () => {
  it("splits a text into its lines, trimmed, without the blank ones", () => {
    expect(profileLines(" One \r\n\r\nTwo\rThree\n \n")).toEqual(["One", "Two", "Three"]);
    expect(profileLines("   ")).toEqual([]);
  });
});

describe("trimProfile", () => {
  it("stores texts trimmed, lists a line per item, and picks once each in the order shown", () => {
    expect(trimProfile({
      name: " Dan ",
      work: " Engineer ",
      audience: { picks: ["customers", "social_media", "customers"], other: " Parents ", needs: " Calm advice " },
      goal: { picks: ["teach", "pitch"], other: " Talks " },
      story: " One \n\n Two ",
      belief: "  ",
      improve: "Pace\r\n",
    })).toEqual({
      name: "Dan",
      work: "Engineer",
      audience: { picks: ["social_media", "customers"], other: "Parents", needs: "Calm advice" },
      goal: { picks: ["pitch", "teach"], other: "Talks" },
      story: "One\nTwo",
      belief: "",
      improve: "Pace",
    });
  });
});

describe("profileChanges", () => {
  it("sends only the groups that changed, trimmed, under the names PATCH takes", () => {
    expect(profileChanges(PROFILE, { ...PROFILE, name: "  Daniel " })).toEqual({ display_name: "Daniel" });
    expect(profileChanges(PROFILE, { ...PROFILE, work: "Staff engineer", improve: "Pace\n\nFillers" })).toEqual({
      profession: "Staff engineer", improve: "Pace\nFillers",
    });
  });

  it("sends a group whole when any part of it changed", () => {
    expect(profileChanges(PROFILE, { ...PROFILE, audience: { ...PROFILE.audience, needs: "Short videos." } })).toEqual({
      audience: { picks: ["social_media", "customers"], other: "", needs: "Short videos." },
    });
    expect(profileChanges(PROFILE, { ...PROFILE, goal: { picks: ["create_content"], other: "Talks" } })).toEqual({
      goal: { picks: ["create_content"], other: "Talks" },
    });
  });

  it("sends nothing when nothing changed beyond spaces, blank lines or the order of the picks", () => {
    expect(profileChanges(PROFILE, PROFILE)).toBeNull();
    expect(profileChanges(PROFILE, {
      ...PROFILE,
      name: " Dan ",
      audience: { ...PROFILE.audience, picks: ["customers", "social_media"] },
      story: `${PROFILE.story.replace("\n", "\n\n")}\n`,
    })).toBeNull();
  });

  it("sends a cleared field, which a save refuses", () => {
    expect(profileChanges(PROFILE, { ...PROFILE, work: "  " })).toEqual({ profession: "" });
  });

  it("does not send an older text nobody changed, even one longer than a save allows", () => {
    const older = { ...PROFILE, story: "x".repeat(900) };
    expect(profileChanges(older, { ...older, belief: "Ship small." })).toEqual({ belief: "Ship small." });
  });
});

describe("profileProblems", () => {
  it("finds nothing in a body a save takes, optional texts emptied included", () => {
    expect(profileProblems({ display_name: "Dan", story: "", belief: "  ", improve: "", audience: { picks: [], other: "Parents", needs: "" } })).toEqual([]);
    expect(profileProblems({})).toEqual([]);
  });

  it("refuses an emptied name or work", () => {
    expect(profileProblems({ display_name: " ", profession: "" })).toEqual([
      { field: "display_name", reason: "empty" },
      { field: "profession", reason: "empty" },
    ]);
  });

  it("refuses an audience or a goal with no pick and no Other, whatever the needs", () => {
    expect(profileProblems({ audience: { picks: [], other: " ", needs: "Developers" }, goal: { picks: [], other: "" } })).toEqual([
      { field: "audience", reason: "no_pick" },
      { field: "goal", reason: "no_pick" },
    ]);
  });

  it("refuses a name over 80 characters and any other text over 500, counted after trimming", () => {
    expect(profileProblems({ display_name: ` ${"x".repeat(80)} `, story: ` ${"x".repeat(500)} ` })).toEqual([]);
    expect(profileProblems({
      display_name: "x".repeat(81),
      profession: "x".repeat(501),
      audience: { picks: ["peers"], other: "x".repeat(501), needs: "x".repeat(501) },
      goal: { picks: ["teach"], other: "x".repeat(501) },
      story: "x".repeat(501),
      belief: "x".repeat(501),
      improve: "x".repeat(501),
    }).map(({ field }) => field)).toEqual([
      "display_name", "profession", "audience.other", "audience.needs", "goal.other", "story", "belief", "improve",
    ]);
  });
});

describe("textCount", () => {
  it("shows nothing until 400 of 500 characters", () => {
    expect(textCount(0, 500)).toBeNull();
    expect(textCount(120, 500)).toBeNull();
    expect(textCount(399, 500)).toBeNull();
  });

  it("counts from 400 characters up to the limit, as the board's 460/500", () => {
    expect(textCount(400, 500)).toBe("400/500");
    expect(textCount(460, 500)).toBe("460/500");
    expect(textCount(500, 500)).toBe("500/500");
  });

  it("shows how far an older text is over the limit", () => {
    expect(textCount(620, 500)).toBe("620/500");
  });
});
