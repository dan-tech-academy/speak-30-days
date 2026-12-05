import { describe, expect, it } from "vitest";
import {
  ABOUT_QUESTIONS, CODE_LENGTH, CODE_TRIES, EMPTY_ANSWERS, EMPTY_DRAFT, RESEND_SECONDS, SCRIPT_LANGUAGES, aboutAnswers, aboutChanges,
  aboutProblem, checkLine, composeProfileText, defaultChoices, enterDigits, failureRedirect, firstMissingAnswer, firstProfileBody,
  journeyRequestBody, lastCodeWorks, missingStep, parseDraft, pathAfterSignIn, profileTextFits, refusedCode, refusedEmail,
  retryAfterSeconds, safeNextPath, sendsAtOnce, setupBar, stepPath, waitText, type AboutAnswers, type JourneyDraft,
} from "./onboarding-flow";
import { readProfile } from "./profile-rules";
import { journeyCreateSchema, personaCreateSchema } from "./schemas";

const dan: AboutAnswers = {
  name: "Dan",
  work: "Software engineer for 8 years, training to become a tech influencer.",
  audience: { picks: ["social_media", "customers"], other: "", needs: "Developers who want to learn faster and build in public." },
  story: "",
  belief: "",
};

describe("stepPath", () => {
  it("puts the first journey under onboarding and later ones under journeys/new", () => {
    expect(stepPath("first", "about")).toBe("/onboarding/about");
    expect(stepPath("new", "check")).toBe("/journeys/new/check");
  });
});

describe("setupBar", () => {
  const first = ["Goal", "About you", "Journey"];
  const later = ["Goal", "Journey"];

  it("shows the first journey's three steps, each labelled, with the brand", () => {
    expect(setupBar("first", "goal")).toEqual({ steps: first, current: 0, label: "Step 1 of 3", name: "Step 1 of 3", back: false });
    expect(setupBar("first", "about")).toEqual({ steps: first, current: 1, label: "Step 2 of 3", name: "Step 2 of 3", back: false });
    expect(setupBar("first", "setup")).toEqual({ steps: first, current: 2, label: "Step 3 of 3", name: "Step 3 of 3", back: false });
  });

  it("shows a later journey's two steps, with \"‹ Today\" in the brand's place", () => {
    expect(setupBar("new", "goal")).toEqual({ steps: later, current: 0, label: "Step 1 of 2", name: "Step 1 of 2", back: true });
    expect(setupBar("new", "setup")).toEqual({ steps: later, current: 1, label: "Step 2 of 2", name: "Step 2 of 2", back: true });
  });

  it("marks every step done on the device check, which shows no label", () => {
    expect(setupBar("first", "check")).toEqual({ steps: first, current: 3, label: null, name: "All 3 setup steps done", back: false });
    expect(setupBar("new", "check")).toEqual({ steps: later, current: 2, label: null, name: "Both setup steps done", back: false });
  });

  it("marks every step done on Ready, labelled as done", () => {
    expect(setupBar("first", "ready")).toEqual({ steps: first, current: 3, label: "Done 3 of 3", name: "All 3 setup steps done", back: false });
    expect(setupBar("new", "ready")).toEqual({ steps: later, current: 2, label: "Done 2 of 2", name: "Both setup steps done", back: false });
  });
});

describe("checkLine", () => {
  it("keeps the first journey's first day on camera", () => {
    expect(checkLine("first", "Dan")).toBe("Hello, I'm Dan. This is my first day on camera.");
    expect(checkLine("first", "")).toBe("Hello. This is my first day on camera.");
  });

  it("starts day 1 of a later journey", () => {
    expect(checkLine("new", "Dan")).toBe("Hello, I'm Dan. This is day 1 of my new journey.");
    expect(checkLine("new", "  ")).toBe("Hello. This is day 1 of my new journey.");
  });

  it("trims the name", () => {
    expect(checkLine("new", "  Dan Tran ")).toBe("Hello, I'm Dan Tran. This is day 1 of my new journey.");
  });
});

describe("composeProfileText", () => {
  it("writes the goals, then each answered question with its answer", () => {
    expect(composeProfileText(["personal_brand", "create_content"], dan)).toBe(
      "What do you want to be on camera for?\nBuild a personal brand, Create content\n\n"
      + "What should we call you?\nDan\n\n"
      + "What do you do, and what are you working on?\nSoftware engineer for 8 years, training to become a tech influencer.\n\n"
      + "Who are you talking to?\nSocial media viewers, Customers\n\n"
      + "What do they need from you?\nDevelopers who want to learn faster and build in public.",
    );
  });

  it("writes the audience as the words of its picks in the order shown, then Other", () => {
    const text = composeProfileText([], { ...dan, audience: { picks: ["customers", "social_media"], other: " Parents ", needs: " " } });
    expect(text).toContain("Who are you talking to?\nSocial media viewers, Customers, Parents");
    expect(text).not.toContain("What do they need from you?");
  });

  it("leaves out empty answers and the goal block when no goal is picked", () => {
    const text = composeProfileText([], { ...EMPTY_ANSWERS, name: "  Dan  ", belief: "Ship small." });
    expect(text).toBe("What should we call you?\nDan\n\nA belief you hold\nShip small.");
  });
});

describe("firstMissingAnswer and profileTextFits", () => {
  it("names the first empty required answer in screen order", () => {
    expect(firstMissingAnswer(dan)).toBeNull();
    expect(firstMissingAnswer({ ...dan, work: "   " })).toBe("work");
    expect(firstMissingAnswer(EMPTY_ANSWERS)).toBe("name");
    expect(ABOUT_QUESTIONS.filter((question) => !question.required).map(({ key }) => key)).toEqual(["needs", "story", "belief"]);
  });

  it("takes a pick or Other as the audience, and not the needs alone", () => {
    expect(firstMissingAnswer({ ...dan, audience: { picks: [], other: " ", needs: "Developers" } })).toBe("audience");
    expect(firstMissingAnswer({ ...dan, audience: { picks: [], other: "Parents", needs: "" } })).toBeNull();
    expect(firstMissingAnswer({ ...dan, audience: { picks: ["peers"], other: "", needs: "" } })).toBeNull();
  });

  it("accepts a profile text between 200 and 30,000 characters", () => {
    expect(profileTextFits(composeProfileText(["personal_brand"], dan))).toBe(true);
    expect(profileTextFits(composeProfileText([], { ...EMPTY_ANSWERS, name: "D", work: "dev", audience: { picks: [], other: "devs", needs: "" } }))).toBe(false);
    expect(profileTextFits("x".repeat(30_001))).toBe(false);
  });
});

describe("About's answers once a profile is stored", () => {
  const stored: AboutAnswers = { ...dan, story: "The demo broke.\nI told the story instead.", belief: "Ship small." };

  it("shows the answers of the profile as Me shows it", () => {
    const profile = readProfile({
      display_name: "Dan", current_work: dan.work, audience_picks: ["customers", "social_media"], audience_other: "",
      audience_needs: dan.audience.needs, goal_picks: ["pitch"], stories: ["The demo broke.", "I told the story instead."],
      opinions: ["Ship small."], speaking_improvements: ["Fillers"],
    });
    expect(aboutAnswers(profile)).toEqual(stored);
  });

  it("sends only the groups whose answers changed, as Me's dialog does, and nothing when none did", () => {
    const work = "Staff engineer, building a reading app for kids.";
    expect(aboutChanges(stored, { ...stored, work })).toEqual({ profession: work });
    expect(aboutChanges(stored, { ...stored, name: " Daniel ", belief: "Ship small.\nShip often." })).toEqual({
      display_name: "Daniel", belief: "Ship small.\nShip often.",
    });
    expect(aboutChanges(stored, { ...stored, audience: { ...stored.audience, other: "Parents" } })).toEqual({
      audience: { ...stored.audience, other: "Parents" },
    });
    expect(aboutChanges(stored, { ...stored, work: ` ${stored.work} `, story: "The demo broke.\n\nI told the story instead." })).toBeNull();
  });

  it("does not send an older answer nobody changed, even one longer than a save allows", () => {
    const older: AboutAnswers = { ...stored, audience: { picks: [], other: "", needs: "x".repeat(600) } };
    expect(aboutChanges(older, { ...older, name: "Daniel" })).toEqual({ display_name: "Daniel" });
    expect(aboutProblem(older, { ...older, name: "Daniel" })).toBeNull();
  });
});

describe("aboutProblem", () => {
  it("names the answer a save would refuse, and why, in screen order", () => {
    expect(aboutProblem(dan, { ...dan, work: " " })).toEqual({ key: "work", reason: "empty" });
    expect(aboutProblem(dan, { ...dan, name: "x".repeat(81), story: "x".repeat(501) })).toEqual({ key: "name", reason: "too_long" });
    expect(aboutProblem(dan, { ...dan, audience: { picks: [], other: "", needs: "Developers" } })).toEqual({ key: "audience", reason: "no_pick" });
    expect(aboutProblem(dan, { ...dan, audience: { ...dan.audience, other: "x".repeat(501) } })).toEqual({ key: "audience", reason: "too_long" });
    expect(aboutProblem(dan, { ...dan, belief: "x".repeat(501) })).toEqual({ key: "belief", reason: "too_long" });
    expect(aboutProblem(dan, dan)).toBeNull();
  });

  it("checks a first profile's audience, which is stored as written", () => {
    expect(aboutProblem(null, dan)).toBeNull();
    expect(aboutProblem(null, { ...dan, audience: { picks: [], other: "", needs: "" } })).toEqual({ key: "audience", reason: "no_pick" });
    expect(aboutProblem(null, { ...dan, audience: { ...dan.audience, needs: "x".repeat(501) } })).toEqual({ key: "needs", reason: "too_long" });
  });
});

describe("firstProfileBody", () => {
  it("is a body the profile API takes, with About's audience and the Goal step's picks", () => {
    const persona = {
      display_name: "Dan", detected_language: "en", profession: "Software engineer", current_work: dan.work, expertise: [],
      goals: [], audience: "", stories: [], opinions: [], interests: [], communication_style: "", speaking_improvements: [],
    };
    const text = composeProfileText(["personal_brand", "pitch"], dan);
    const body = firstProfileBody(["personal_brand", "pitch"], dan, text, persona);
    expect(body.about).toEqual({ audience: dan.audience, goal: { picks: ["personal_brand", "pitch"], other: "" } });
    expect(personaCreateSchema.safeParse(body).success).toBe(true);
  });
});

describe("parseDraft", () => {
  const olderChoices = { days: 60, take_seconds: 120, language: "ja", focus: "Pitch my side project.", reminder_enabled: false, reminder_hour: 7 };
  const stored = {
    goals: ["create_content", "personal_brand", "nonsense"],
    about: dan,
    choices: { ...olderChoices, speaking_style: ["friendly", "storytelling"], speaking_style_other: "Like a podcast host" },
    request_id: "6f9c0c3e-8f5a-4c3b-9a7e-2d1f4b6a8c90",
  };

  it("keeps a well-formed draft, goals in screen order", () => {
    expect(parseDraft(stored)).toEqual({ ...stored, goals: ["personal_brand", "create_content"] });
  });

  it("reads choices kept before the speaking style as having none, and keeps the rest", () => {
    expect(parseDraft({ ...stored, choices: olderChoices }).choices).toEqual({ ...olderChoices, speaking_style: [], speaking_style_other: "" });
  });

  it("keeps the speaking styles it knows once each, in the order shown, and Other up to its limit", () => {
    const choices = { ...stored.choices, speaking_style: ["storytelling", "loud", "friendly", "storytelling"], speaking_style_other: "x".repeat(600) };
    expect(parseDraft({ ...stored, choices }).choices).toEqual({ ...stored.choices, speaking_style: ["friendly", "storytelling"], speaking_style_other: "x".repeat(500) });
  });

  it("reads a speaking style of the wrong type as none, and keeps the other choices", () => {
    expect(parseDraft({ ...stored, choices: { ...stored.choices, speaking_style: "friendly", speaking_style_other: 7 } }).choices)
      .toEqual({ ...olderChoices, speaking_style: [], speaking_style_other: "" });
  });

  it("keeps the audiences it knows once each, in the order shown", () => {
    const audience = { picks: ["customers", "fans", "social_media", "customers"], other: "Parents", needs: "" };
    expect(parseDraft({ ...stored, about: { ...dan, audience } }).about?.audience).toEqual({
      picks: ["social_media", "customers"], other: "Parents", needs: "",
    });
  });

  it("reads About from a draft kept before the audience picks: its audience text is what they need, with no pick", () => {
    const older = { name: "Dan", work: dan.work, audience: "Developers who build in public.", story: "The demo broke.", opinion: "Ship small." };
    expect(parseDraft({ ...stored, about: older }).about).toEqual({
      name: "Dan",
      work: dan.work,
      audience: { picks: [], other: "", needs: "Developers who build in public." },
      story: "The demo broke.",
      belief: "Ship small.",
    });
  });

  it("drops what is malformed instead of trusting it", () => {
    expect(parseDraft(null)).toEqual(EMPTY_DRAFT);
    expect(parseDraft("draft")).toEqual(EMPTY_DRAFT);
    expect(parseDraft([stored])).toEqual(EMPTY_DRAFT);
    expect(parseDraft({ ...stored, goals: "personal_brand" }).goals).toEqual([]);
    expect(parseDraft({ ...stored, about: { name: "Dan" } }).about).toBeNull();
    expect(parseDraft({ ...stored, about: { ...dan, audience: 7 } }).about).toBeNull();
    expect(parseDraft({ ...stored, about: { ...dan, audience: { picks: "customers", other: "", needs: "" } } }).about).toBeNull();
    expect(parseDraft({ ...stored, about: { ...dan, audience: { picks: [], other: "" } } }).about).toBeNull();
    expect(parseDraft({ ...stored, choices: { ...stored.choices, days: 45 } }).choices).toBeNull();
    expect(parseDraft({ ...stored, choices: { ...stored.choices, language: "xx" } }).choices).toBeNull();
    expect(parseDraft({ ...stored, choices: { ...stored.choices, reminder_hour: 24 } }).choices).toBeNull();
    expect(parseDraft({ ...stored, request_id: "not-a-key" }).request_id).toBeNull();
  });
});

describe("missingStep", () => {
  const choices = defaultChoices({ enabled: true, hour: 20 });
  const ready: JourneyDraft = { goals: ["personal_brand"], about: dan, choices, request_id: null };

  it("asks for a goal first", () => {
    expect(missingStep("new", { ...ready, goals: [] }, true)).toBe("goal");
    expect(missingStep("first", EMPTY_DRAFT, false)).toBe("goal");
  });

  it("asks a first journey for the About answers unless a profile is stored", () => {
    expect(missingStep("first", { ...ready, about: null }, false)).toBe("about");
    expect(missingStep("first", { ...ready, about: { ...dan, audience: { picks: [], other: "", needs: "Developers" } } }, false)).toBe("about");
    expect(missingStep("first", { ...ready, about: null }, true)).toBeNull();
    expect(missingStep("new", { ...ready, about: null }, false)).toBeNull();
  });

  it("asks again for About answers the draft carries incomplete, which the device check would save", () => {
    expect(missingStep("first", { ...ready, about: { ...dan, name: " " } }, true)).toBe("about");
    expect(missingStep("first", ready, true)).toBeNull();
  });

  it("asks for the setup choices last", () => {
    expect(missingStep("first", { ...ready, choices: null }, false)).toBe("setup");
    expect(missingStep("new", { ...ready, choices: null }, true)).toBe("setup");
    expect(missingStep("first", ready, false)).toBeNull();
  });
});

describe("journeyRequestBody", () => {
  it("is a body the journey route accepts", () => {
    const draft: JourneyDraft = { goals: ["personal_brand"], about: dan, choices: null, request_id: "6f9c0c3e-8f5a-4c3b-9a7e-2d1f4b6a8c90" };
    const choices = { ...defaultChoices({ enabled: true, hour: 20 }), focus: "  Explaining code on camera.  " };
    const body = journeyRequestBody(draft, choices, "Asia/Ho_Chi_Minh");
    expect(body).toEqual({
      goals: ["personal_brand"], days: 30, take_seconds: 90, language: "en", focus: "Explaining code on camera.",
      speaking_style: [], speaking_style_other: "",
      reminder_enabled: true, reminder_hour: 20, timezone: "Asia/Ho_Chi_Minh", request_id: "6f9c0c3e-8f5a-4c3b-9a7e-2d1f4b6a8c90",
    });
    expect(journeyCreateSchema.safeParse(body).success).toBe(true);
    expect(journeyCreateSchema.safeParse(journeyRequestBody(draft, choices, null)).success).toBe(true);
    expect("timezone" in journeyRequestBody(draft, choices, null)).toBe(false);
  });

  it("sends the speaking styles once each, in the order shown, and Other trimmed", () => {
    const draft: JourneyDraft = { goals: ["teach"], about: null, choices: null, request_id: null };
    const choices = {
      ...defaultChoices({ enabled: true, hour: 20 }),
      speaking_style: ["storytelling" as const, "calm" as const, "storytelling" as const],
      speaking_style_other: "  Like a podcast host  ",
    };
    const body = journeyRequestBody(draft, choices, null);
    expect([body.speaking_style, body.speaking_style_other]).toEqual([["calm", "storytelling"], "Like a podcast host"]);
    expect(journeyCreateSchema.parse(body)).toMatchObject({ speaking_style: ["calm", "storytelling"], speaking_style_other: "Like a podcast host" });
  });

  it("starts from 30 days, 90 seconds, English and no speaking style, with the account's reminder", () => {
    expect(defaultChoices({ enabled: false, hour: 7 })).toEqual({
      days: 30, take_seconds: 90, language: "en", focus: "", speaking_style: [], speaking_style_other: "", reminder_enabled: false, reminder_hour: 7,
    });
    expect(defaultChoices({ enabled: true, hour: 31 }).reminder_hour).toBe(20);
  });
});

describe("failureRedirect", () => {
  it("opens the upgrade screen when Free has no free slot", () => {
    expect(failureRedirect("new", "journey", 402, "journey_limit")).toBe("/pro");
  });

  it("returns refused profile answers to About", () => {
    expect(failureRedirect("first", "profile", 400, "invalid_persona_length")).toBe("/onboarding/about");
    expect(failureRedirect("new", "journey", 400, "persona_required")).toBe("/onboarding/about");
  });

  it("returns a lost session to the setup step, which asks to sign in", () => {
    expect(failureRedirect("first", "journey", 401, "unauthorized")).toBe("/onboarding/setup");
    expect(failureRedirect("new", "profile", 401, "unauthorized")).toBe("/journeys/new/setup");
  });

  it("keeps the device check, with its failure and Try again, for everything else", () => {
    expect(failureRedirect("first", "profile", 503, "ai_unavailable")).toBeNull();
    expect(failureRedirect("first", "profile", 429, "ai_rate_limited")).toBeNull();
    expect(failureRedirect("first", "journey", 503, "ai_unavailable")).toBeNull();
    expect(failureRedirect("new", "journey", 502, "ai_request_failed")).toBeNull();
    expect(failureRedirect("new", "journey", 429, "ai_rate_limited")).toBeNull();
    expect(failureRedirect("new", "journey", 500, null)).toBeNull();
  });
});

describe("safeNextPath and pathAfterSignIn", () => {
  const origin = "https://30speaks.app";

  it("keeps same-origin paths only", () => {
    expect(safeNextPath("/journeys/abc?tab=takes#day-8", origin)).toBe("/journeys/abc?tab=takes#day-8");
    expect(safeNextPath(null, origin)).toBeNull();
    expect(safeNextPath("https://evil.example/", origin)).toBeNull();
    expect(safeNextPath("//evil.example/", origin)).toBeNull();
    expect(safeNextPath("/\\evil.example/", origin)).toBeNull();
  });

  it("refuses paths whose dot segments collapse into another site", () => {
    for (const value of ["/.//evil.example", "/..//evil.example", "/%2e//evil.example", "/./\\evil.example", "/x/..//evil.example/path", "/pro/..//evil.example"]) {
      expect(safeNextPath(value, origin)).toBeNull();
    }
    expect(safeNextPath("/pro/../today", origin)).toBe("/today");
  });

  it("sends a running journey to Today and a new account to journey setup", () => {
    expect(pathAfterSignIn(null, true)).toBe("/today");
    expect(pathAfterSignIn(null, false)).toBe("/onboarding/goal");
  });

  it("follows next with a running journey, or to a payment page for anyone", () => {
    expect(pathAfterSignIn("/journeys/abc", true)).toBe("/journeys/abc");
    expect(pathAfterSignIn("/journeys/abc", false)).toBe("/onboarding/goal");
    expect(pathAfterSignIn("/pro", false)).toBe("/pro");
    expect(pathAfterSignIn("/pro?plan=yearly", false)).toBe("/pro?plan=yearly");
    expect(pathAfterSignIn("/pro/vietqr?plan=yearly", false)).toBe("/pro/vietqr?plan=yearly");
    expect(pathAfterSignIn("/billing", false)).toBe("/billing");
    expect(pathAfterSignIn("/pricing", false)).toBe("/pricing");
  });

  it("does not take a path that only starts like a payment page for one", () => {
    expect(pathAfterSignIn("/progress", false)).toBe("/onboarding/goal");
    expect(pathAfterSignIn("/products", false)).toBe("/onboarding/goal");
    expect(pathAfterSignIn("/pricingx", false)).toBe("/onboarding/goal");
  });

  it("goes to a payment page that came through safeNextPath", () => {
    expect(pathAfterSignIn(safeNextPath("/pro/vietqr?plan=yearly", origin), false)).toBe("/pro/vietqr?plan=yearly");
    expect(pathAfterSignIn(safeNextPath("//evil.example/pro", origin), false)).toBe("/onboarding/goal");
  });
});

describe("enterDigits", () => {
  const empty = Array<string>(CODE_LENGTH).fill("");

  it("fills one box and moves on", () => {
    expect(enterDigits(empty, 0, "4")).toEqual({ digits: ["4", "", "", "", "", ""], focus: 1 });
  });

  it("keeps every digit of the code as the mail writes it", () => {
    expect(enterDigits(empty, 0, "481 902")).toEqual({ digits: ["4", "8", "1", "9", "0", "2"], focus: 5 });
    expect(enterDigits(empty, 0, " 481 902\n")).toEqual({ digits: ["4", "8", "1", "9", "0", "2"], focus: 5 });
    expect(enterDigits(empty, 0, "Code: 481-902")).toEqual({ digits: ["4", "8", "1", "9", "0", "2"], focus: 5 });
  });

  it("fills every box with a whole code pasted into any box", () => {
    expect(enterDigits(["7", "7", "", "", "", ""], 2, "481 902")).toEqual({ digits: ["4", "8", "1", "9", "0", "2"], focus: 5 });
    expect(enterDigits(empty, 5, "4819023")).toEqual({ digits: ["4", "8", "1", "9", "0", "2"], focus: 5 });
  });

  it("fills the boxes from the box typed in with part of a code", () => {
    expect(enterDigits(["4", "8", "", "", "", ""], 2, "19")).toEqual({ digits: ["4", "8", "1", "9", "", ""], focus: 4 });
    expect(enterDigits(["4", "8", "1", "9", "", ""], 4, "0 2 3")).toEqual({ digits: ["4", "8", "1", "9", "0", "2"], focus: 5 });
  });

  it("clears the box when nothing usable was typed", () => {
    expect(enterDigits(["4", "8", "", "", "", ""], 1, "")).toEqual({ digits: ["4", "", "", "", "", ""], focus: 1 });
    expect(enterDigits(["4", "8", "", "", "", ""], 1, "x")).toEqual({ digits: ["4", "", "", "", "", ""], focus: 1 });
  });
});

describe("sendsAtOnce", () => {
  const empty = Array<string>(CODE_LENGTH).fill("");
  const full = ["4", "8", "1", "9", "2", "0"];

  it("sends a code once its last empty box is filled", () => {
    expect(sendsAtOnce(["4", "8", "1", "9", "2", ""], full, "0")).toBe(true);
    expect(sendsAtOnce(["4", "8", "", "9", "2", "0"], full, "1")).toBe(true);
    expect(sendsAtOnce(empty, ["4", "", "", "", "", ""], "4")).toBe(false);
  });

  it("sends a whole code pasted or filled in at once, even over a full code", () => {
    expect(sendsAtOnce(empty, full, "481 920")).toBe(true);
    expect(sendsAtOnce(full, ["4", "8", "1", "9", "0", "2"], "481902")).toBe(true);
  });

  it("waits for Confirm when a digit of a full code changes", () => {
    expect(sendsAtOnce(full, ["4", "8", "1", "9", "0", "0"], "0")).toBe(false);
    expect(sendsAtOnce(full, ["7", "8", "1", "9", "2", "0"], "7")).toBe(false);
  });
});

describe("refusedCode", () => {
  it("keeps a wrong code to be fixed while tries are left", () => {
    expect(refusedCode("invalid_code", 1)).toBe("wrong");
    expect(refusedCode("invalid_code", CODE_TRIES - 1)).toBe("wrong");
  });

  it("asks for a new code once the code expired or its five tries are spent", () => {
    expect(CODE_TRIES).toBe(5);
    expect(refusedCode("code_expired", 0)).toBe("expired");
    expect(refusedCode("code_expired", 2)).toBe("expired");
    expect(refusedCode("invalid_code", CODE_TRIES)).toBe("expired");
  });

  it("says nothing about the code for other refusals", () => {
    expect(refusedCode(null, 1)).toBeNull();
    expect(refusedCode("unauthorized", 1)).toBeNull();
  });
});

describe("refusedEmail", () => {
  it("names an address the request route does not accept", () => {
    expect(refusedEmail("invalid_email")).toBe("invalid");
  });

  it("says the code was not sent for a mail that failed, a server error or an answer with no code", () => {
    expect(refusedEmail("email_unavailable")).toBe("unsent");
    expect(refusedEmail("server_error")).toBe("unsent");
    expect(refusedEmail(null)).toBe("unsent");
  });

  it("leaves too many requests to its own line", () => {
    expect(refusedEmail("rate_limited")).toBeNull();
  });
});

describe("retryAfterSeconds", () => {
  it("waits as long as the request route says", () => {
    expect(retryAfterSeconds({ error: "rate_limited", retry_after: 24 })).toBe(24);
    expect(retryAfterSeconds({ error: "rate_limited", retry_after: 1 })).toBe(1);
  });

  it("waits the whole interval without a usable value", () => {
    expect(RESEND_SECONDS).toBe(30);
    expect(retryAfterSeconds({ error: "rate_limited" })).toBe(30);
    expect(retryAfterSeconds({ retry_after: 0 })).toBe(30);
    expect(retryAfterSeconds({ retry_after: 2.5 })).toBe(30);
    expect(retryAfterSeconds({ retry_after: "24" })).toBe(30);
    expect(retryAfterSeconds(null)).toBe(30);
  });
});

describe("lastCodeWorks", () => {
  it("takes only the request route's own word for it", () => {
    expect(lastCodeWorks({ error: "rate_limited", retry_after: 24, code_valid: true })).toBe(true);
    for (const body of [{ error: "rate_limited", retry_after: 24, code_valid: false }, { error: "rate_limited" }, { code_valid: 1 }, null]) {
      expect(lastCodeWorks(body)).toBe(false);
    }
  });
});

describe("waitText", () => {
  it("counts a wait under a minute in seconds", () => {
    expect(waitText(1)).toBe("1 second");
    expect(waitText(24)).toBe("24 seconds");
    expect(waitText(24, "\u00a0")).toBe("24\u00a0seconds");
  });

  it("counts a longer wait in minutes, then in hours, never ending before it is over", () => {
    expect(waitText(60)).toBe("1 minute");
    expect(waitText(61)).toBe("2 minutes");
    expect(waitText(60 * 60)).toBe("60 minutes");
    expect(waitText(90 * 60)).toBe("90 minutes");
    expect(waitText(90 * 60 + 1)).toBe("2 hours");
    expect(waitText(24 * 60 * 60)).toBe("24 hours");
  });
});

describe("SCRIPT_LANGUAGES", () => {
  it("offers the twenty script languages once each, English first", () => {
    const codes = SCRIPT_LANGUAGES.map(({ code }) => code);
    expect(codes).toHaveLength(20);
    expect(new Set(codes).size).toBe(20);
    expect(codes[0]).toBe("en");
    expect(codes).toContain("vi");
  });
});
