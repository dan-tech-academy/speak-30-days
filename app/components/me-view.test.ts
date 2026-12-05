import { describe, expect, it } from "vitest";
import { FREE_QUOTA_BYTES, PRO_QUOTA_BYTES } from "@/lib/billing/plans";
import type { MeView } from "@/lib/journeys";
import { EMPTY_PROFILE, PROFILE_PARTS } from "@/lib/profile-rules";
import {
  emptyFieldMessage,
  meHeading,
  meRows,
  meScreenView,
  PROFILE_FIELDS,
  problemMessage,
  refusedProblem,
  storagePercent,
  type MeProfile,
} from "./me-view";

// A speaker profile as Me shows it: the MeProfile board's sample, its story shortened.
const PROFILE: MeProfile = {
  name: "Dan",
  work: "Software engineer for 8 years, building a reading app for kids.",
  audience: { picks: ["social_media", "customers"], other: "", needs: "Developers who want to grow online, and parents of young readers." },
  goal: { picks: ["personal_brand", "create_content"], other: "" },
  story: "My first talk at a meetup: I froze for ten seconds, then told the room I was terrified.",
  belief: "Engineers who explain their work well get promoted faster than the ones who only write good code.",
  improve: "",
};

// Dan's account as the seed stores it, with the profile above: Pro by card until Dec 29, 2026, 312 MB stored
// with no limit, reminder at 8 PM.
const DAN: MeView = {
  name: "Dan",
  email: "dan@example.com",
  timezone: "Asia/Ho_Chi_Minh",
  profile: PROFILE,
  reminder: { enabled: true, hour: 20 },
  membership: { is_pro: true, pro_until: 1_798_520_400_000, source: "polar", polar_customer: true },
  storage: { used_bytes: 327_155_713, quota_bytes: PRO_QUOTA_BYTES },
};

const FREE_MEMBERSHIP: MeView["membership"] = { is_pro: false, pro_until: null, source: null, polar_customer: false };

describe("meScreenView", () => {
  it("prints the Me artboard's values for the seeded account", () => {
    expect(meScreenView(DAN)).toEqual({
      email: "dan@example.com",
      profile: PROFILE,
      profileMissing: false,
      reminder: { on: true, hour: 20 },
      membership: { pro: true, until: "Pro until Dec 29, 2026", portal: true },
      storage: { label: "312 MB of unlimited", percent: null },
    });
  });

  it("dates the end of Pro in the account's time zone, not the server's", () => {
    // 20:00 UTC on Dec 28 is already Dec 29 in Ho Chi Minh City.
    const view = meScreenView({ ...DAN, membership: { ...DAN.membership, pro_until: Date.UTC(2026, 11, 28, 20) } });
    expect(view.membership).toEqual({ pro: true, until: "Pro until Dec 29, 2026", portal: true });
  });

  it("follows the reminder setting", () => {
    expect(meScreenView({ ...DAN, reminder: { enabled: false, hour: 7 } }).reminder).toEqual({ on: false, hour: 7 });
  });

  it("leaves the profile empty before one exists", () => {
    expect(meScreenView({ ...DAN, name: null, profile: null }).profile).toEqual({
      name: "", work: "", audience: { picks: [], other: "", needs: "" }, goal: { picks: [], other: "" }, story: "", belief: "", improve: "",
    });
    expect(meScreenView({ ...DAN, name: null, profile: null }).profile).toEqual(EMPTY_PROFILE);
    expect(meScreenView({ ...DAN, name: null, profile: null }).profileMissing).toBe(true);
    expect(meScreenView(DAN).profileMissing).toBe(false);
  });

  it("shows a Free member's membership with the Free quota, and a full track past it", () => {
    const free = meScreenView({ ...DAN, membership: FREE_MEMBERSHIP, storage: { used_bytes: 32_505_856, quota_bytes: FREE_QUOTA_BYTES } });
    expect(free.membership).toEqual({ pro: false });
    expect(free.storage).toEqual({ label: "31 MB of 100 MB", percent: 31 });

    // The seeded Free account holds 265 MB of takes, more than its quota, so its track is full.
    const seeded = meScreenView({ ...DAN, membership: FREE_MEMBERSHIP, storage: { used_bytes: 278_314_285, quota_bytes: FREE_QUOTA_BYTES } });
    expect(seeded.storage).toEqual({ label: "265.4 MB of 100 MB", percent: 100 });
  });

  it("shows a member whose Pro has ended as Free", () => {
    expect(meScreenView({ ...DAN, membership: { ...DAN.membership, is_pro: false } }).membership).toEqual({ pro: false });
  });

  it("links Manage to Pro when the account has no Polar customer", () => {
    expect(meScreenView({ ...DAN, membership: { ...DAN.membership, source: "sepay", polar_customer: false } }).membership)
      .toEqual({ pro: true, until: "Pro until Dec 29, 2026", portal: false });
  });
});

describe("meHeading", () => {
  it("is the speaker's name and its first letter", () => {
    expect(meHeading(PROFILE, "dan@example.com")).toEqual({ name: "Dan", initial: "D" });
    expect(meHeading({ ...PROFILE, name: "ánh" }, "anh@example.com")).toEqual({ name: "ánh", initial: "Á" });
  });

  it("keeps the old heading and takes the avatar letter from the email before there is a name", () => {
    expect(meHeading({ ...PROFILE, name: "" }, "mai@example.com")).toEqual({ name: "Your account", initial: "M" });
  });
});

describe("meRows", () => {
  it("shows the MeProfile board's rows in its order: chips for the picks, the needs under them, and an empty row", () => {
    expect(meRows(PROFILE)).toEqual([
      { key: "work", label: "Work", chips: [], lines: ["Software engineer for 8 years, building a reading app for kids."] },
      {
        key: "audience",
        label: "Audience",
        chips: ["Social media viewers", "Customers"],
        lines: ["Developers who want to grow online, and parents of young readers."],
      },
      { key: "goal", label: "Goal", chips: ["Build a personal brand", "Create content"], lines: [] },
      { key: "story", label: "Story", chips: [], lines: ["My first talk at a meetup: I froze for ten seconds, then told the room I was terrified."] },
      {
        key: "belief",
        label: "Belief",
        chips: [],
        lines: ["Engineers who explain their work well get promoted faster than the ones who only write good code."],
      },
      { key: "improve", label: "To improve", chips: [], lines: [] },
    ]);
  });

  it("puts the picks in the order shown and Other as one more chip after them", () => {
    const rows = meRows({
      ...PROFILE,
      audience: { picks: ["peers", "customers"], other: " Parents of young readers ", needs: "" },
      goal: { picks: ["job_interviews", "pitch"], other: "Grow my YouTube channel" },
    });
    expect(rows[1]).toEqual({ key: "audience", label: "Audience", chips: ["Customers", "Peers in my field", "Parents of young readers"], lines: [] });
    expect(rows[2]).toEqual({
      key: "goal",
      label: "Goal",
      chips: ["Pitch to customers and investors", "Job interviews", "Grow my YouTube channel"],
      lines: [],
    });
  });

  it("shows Other alone as a chip, and the needs alone as the text of an older profile", () => {
    const rows = meRows({
      ...PROFILE,
      audience: { picks: [], other: "", needs: "Developers who build in public" },
      goal: { picks: [], other: "Personal brand, tech videos" },
    });
    expect(rows[1]).toMatchObject({ chips: [], lines: ["Developers who build in public"] });
    expect(rows[2]).toMatchObject({ chips: ["Personal brand, tech videos"], lines: [] });
  });

  it("keeps a list an item per line, without the blank lines", () => {
    const rows = meRows({ ...PROFILE, story: "First talk.\n\n  The demo broke.  \r\nI told the story instead.\n", improve: "Fillers\nPace" });
    expect(rows[3].lines).toEqual(["First talk.", "The demo broke.", "I told the story instead."]);
    expect(rows[5].lines).toEqual(["Fillers", "Pace"]);
  });

  it("leaves every row empty before there is a profile, so each reads Not added yet", () => {
    for (const row of meRows(EMPTY_PROFILE)) {
      expect(row.chips).toEqual([]);
      expect(row.lines).toEqual([]);
    }
    expect(meRows(EMPTY_PROFILE).map((row) => row.label)).toEqual(["Work", "Audience", "Goal", "Story", "Belief", "To improve"]);
  });

  it("treats text of spaces only as empty", () => {
    expect(meRows({ ...PROFILE, work: "  \n ", belief: " " })).toEqual(expect.arrayContaining([
      { key: "work", label: "Work", chips: [], lines: [] },
      { key: "belief", label: "Belief", chips: [], lines: [] },
    ]));
  });
});

describe("PROFILE_FIELDS", () => {
  it("labels each part of the dialog in the words of the Words table, in the dialog's order", () => {
    expect(PROFILE_PARTS.map((part) => PROFILE_FIELDS[part].label)).toEqual([
      "Name", "Work", "Audience", "Your own audience", "What do they need from you?", "Goal", "Your own goal",
      "A moment you remember", "A belief you hold", "What you want to improve",
    ]);
  });

  it("caps the name at 80 characters and every other text at 500; the picks have no cap", () => {
    expect(PROFILE_FIELDS.display_name.max).toBe(80);
    expect(PROFILE_FIELDS.audience.max).toBeNull();
    expect(PROFILE_FIELDS.goal.max).toBeNull();
    for (const part of ["profession", "audience.other", "audience.needs", "goal.other", "story", "belief", "improve"] as const) {
      expect(PROFILE_FIELDS[part].max).toBe(500);
    }
  });
});

describe("emptyFieldMessage", () => {
  it("words the line under a cleared field as the board does", () => {
    expect(emptyFieldMessage("Work")).toBe("Work is empty. Fill it in, then save.");
  });
});

describe("problemMessage", () => {
  it("asks to fill in an emptied name or work", () => {
    expect(problemMessage({ field: "display_name", reason: "empty" })).toBe("Name is empty. Fill it in, then save.");
    expect(problemMessage({ field: "profession", reason: "empty" })).toBe("Work is empty. Fill it in, then save.");
  });

  it("asks for a pick or Other under an audience or goal with neither", () => {
    expect(problemMessage({ field: "audience", reason: "no_pick" })).toBe("Pick at least one audience, or write your own.");
    expect(problemMessage({ field: "goal", reason: "no_pick" })).toBe("Pick at least one goal, or write your own.");
  });

  it("asks to shorten a text over its limit to that limit", () => {
    expect(problemMessage({ field: "story", reason: "too_long" })).toBe("Shorten this to 500 characters, then save.");
    expect(problemMessage({ field: "audience.needs", reason: "too_long" })).toBe("Shorten this to 500 characters, then save.");
    expect(problemMessage({ field: "display_name", reason: "too_long" })).toBe("Shorten this to 80 characters, then save.");
  });
});

describe("refusedProblem", () => {
  it("reads the part and the reason of the profile API's refusal", () => {
    expect(refusedProblem({ error: "invalid_persona", field: "audience.needs", reason: "too_long" })).toEqual({ field: "audience.needs", reason: "too_long" });
    expect(refusedProblem({ error: "invalid_persona", field: "goal", reason: "no_pick" })).toEqual({ field: "goal", reason: "no_pick" });
  });

  it("reads none from an answer that names no part, or one it does not know", () => {
    for (const body of [
      { error: "invalid_persona" },
      { error: "invalid_persona", field: "email", reason: "empty" },
      { error: "invalid_persona", field: "story", reason: "rude" },
      { error: "invalid_persona", field: ["story"], reason: "too_long" },
      null,
      "invalid_persona",
    ]) {
      expect(refusedProblem(body)).toBeNull();
    }
  });
});

describe("storagePercent", () => {
  it("rounds the share of the quota up to whole percent, as the artboards' meters show it", () => {
    expect(storagePercent(327_155_713, 53_687_091_200)).toBe(1);
    expect(storagePercent(327_155_713, 1_073_741_824)).toBe(31);
    expect(storagePercent(512, 1024)).toBe(50);
    expect(storagePercent(1, 1024)).toBe(1);
    expect(storagePercent(0, 1024)).toBe(0);
  });

  it("stays between 0 and 100", () => {
    expect(storagePercent(2048, 1024)).toBe(100);
    expect(storagePercent(-5, 1024)).toBe(0);
  });

  it("is 0 without a quota or a usable figure", () => {
    expect(storagePercent(10, 0)).toBe(0);
    expect(storagePercent(Number.NaN, 1024)).toBe(0);
  });
});
