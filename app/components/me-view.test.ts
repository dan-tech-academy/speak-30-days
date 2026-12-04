import { describe, expect, it } from "vitest";
import { FREE_QUOTA_BYTES, PRO_QUOTA_BYTES } from "@/lib/billing/plans";
import type { MeView } from "@/lib/journeys";
import {
  clearedProfileFields,
  emptyFieldMessage,
  meHeading,
  meScreenView,
  PROFILE_FIELDS,
  profileChanges,
  storagePercent,
  trimProfile,
  type MeProfile,
} from "./me-view";

// Dan as the seed stores him: Pro by card until Dec 29, 2026, 312 MB stored with no limit, reminder at 8 PM.
const DAN: MeView = {
  name: "Dan",
  email: "dan@example.com",
  timezone: "Asia/Ho_Chi_Minh",
  profile: { work: "Software engineer", audience: "Developers who build in public", goal: "Personal brand, tech videos" },
  reminder: { enabled: true, hour: 20 },
  membership: { is_pro: true, pro_until: 1_798_520_400_000, source: "polar", polar_customer: true },
  storage: { used_bytes: 327_155_713, quota_bytes: PRO_QUOTA_BYTES },
};

const FREE_MEMBERSHIP: MeView["membership"] = { is_pro: false, pro_until: null, source: null, polar_customer: false };

const PROFILE: MeProfile = {
  name: "Dan",
  work: "Software engineer",
  audience: "Developers who build in public",
  goal: "Personal brand, tech videos",
};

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
    expect(meScreenView({ ...DAN, name: null, profile: null }).profile).toEqual({ name: "", work: "", audience: "", goal: "" });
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

describe("profileChanges", () => {
  it("sends only the fields that changed, trimmed, under the profile's own names", () => {
    expect(profileChanges(PROFILE, { ...PROFILE, name: "  Daniel " })).toEqual({ display_name: "Daniel" });
    expect(profileChanges(PROFILE, { ...PROFILE, work: "Staff engineer", audience: "Junior developers" }))
      .toEqual({ profession: "Staff engineer", audience: "Junior developers" });
  });

  it("makes a changed Goal line the profile's only goal", () => {
    expect(profileChanges(PROFILE, { ...PROFILE, goal: "Product demos, talks" })).toEqual({ goals: ["Product demos, talks"] });
  });

  it("sends nothing when no field changed beyond its spaces", () => {
    expect(profileChanges(PROFILE, PROFILE)).toBeNull();
    expect(profileChanges(PROFILE, { ...PROFILE, goal: " Personal brand, tech videos  " })).toBeNull();
  });

  it("sends a cleared field, which the server refuses", () => {
    expect(profileChanges(PROFILE, { ...PROFILE, audience: "  " })).toEqual({ audience: "" });
  });

  it("trims what the dialog shows as saved", () => {
    expect(trimProfile({ name: " Dan ", work: "a ", audience: " b", goal: "c" })).toEqual({ name: "Dan", work: "a", audience: "b", goal: "c" });
  });
});

describe("clearedProfileFields", () => {
  it("names the field the person cleared, as MeEditProfileError draws Work", () => {
    expect(clearedProfileFields(PROFILE, { ...PROFILE, work: "" })).toEqual(["work"]);
  });

  it("counts a field of spaces as cleared, because the server trims it", () => {
    expect(clearedProfileFields(PROFILE, { ...PROFILE, name: "   " })).toEqual(["name"]);
    expect(clearedProfileFields(PROFILE, { ...PROFILE, goal: "\t " })).toEqual(["goal"]);
  });

  it("names every cleared field, in the dialog's order", () => {
    const edited = { name: "", work: "Software engineer", audience: " ", goal: "" };
    expect(clearedProfileFields(PROFILE, edited)).toEqual(["name", "audience", "goal"]);
  });

  it("names none when every field has a value", () => {
    expect(clearedProfileFields(PROFILE, PROFILE)).toEqual([]);
    expect(clearedProfileFields(PROFILE, { ...PROFILE, work: " Designer " })).toEqual([]);
  });

  it("leaves out a field that was already empty, because Save does not send it", () => {
    const unnamed = { ...PROFILE, name: "" };
    expect(clearedProfileFields(unnamed, unnamed)).toEqual([]);
    expect(clearedProfileFields(unnamed, { ...unnamed, work: "" })).toEqual(["work"]);
  });

  it("flags exactly the fields that Save would send empty", () => {
    const edited = { ...PROFILE, audience: "  ", goal: "" };
    const changes = profileChanges(PROFILE, edited);
    expect(changes).toEqual({ audience: "", goals: [""] });
    expect(clearedProfileFields(PROFILE, edited)).toEqual(["audience", "goal"]);
  });
});

describe("emptyFieldMessage", () => {
  it("words the line under a cleared field as the board does, for each field", () => {
    expect(emptyFieldMessage("Work")).toBe("Work is empty. Fill it in, then save.");
    expect(PROFILE_FIELDS.map(({ label }) => emptyFieldMessage(label))).toEqual([
      "Name is empty. Fill it in, then save.",
      "Work is empty. Fill it in, then save.",
      "Audience is empty. Fill it in, then save.",
      "Goal is empty. Fill it in, then save.",
    ]);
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
