import { describe, expect, it } from "vitest";
import type { MeView } from "@/lib/journeys";
import { meScreenView, storagePercent } from "./me-view";

// Dan as the seed stores him: Pro by card until Dec 29, 2026, 312 MB of 50 GB, reminder at 8 PM.
const DAN: MeView = {
  name: "Dan",
  email: "dan@example.com",
  timezone: "Asia/Ho_Chi_Minh",
  profile: { work: "Software engineer", audience: "Developers who build in public", goal: "Personal brand, tech videos" },
  reminder: { enabled: true, hour: 20 },
  membership: { is_pro: true, pro_until: 1_798_520_400_000, source: "polar", polar_customer: true },
  storage: { used_bytes: 327_155_713, quota_bytes: 53_687_091_200 },
};

describe("meScreenView", () => {
  it("prints the Me artboard's values for the seeded account", () => {
    expect(meScreenView(DAN)).toEqual({
      name: "Dan",
      initial: "D",
      email: "dan@example.com",
      profile: DAN.profile,
      reminder: { on: true, time: "8:00 PM" },
      proUntil: "Pro until Dec 29, 2026",
      portal: true,
      storage: { label: "312 MB of 50 GB", percent: 1 },
    });
  });

  it("dates the end of Pro in the account's time zone, not the server's", () => {
    // 20:00 UTC on Dec 28 is already Dec 29 in Ho Chi Minh City.
    const view = meScreenView({ ...DAN, membership: { ...DAN.membership, pro_until: Date.UTC(2026, 11, 28, 20) } });
    expect(view.proUntil).toBe("Pro until Dec 29, 2026");
  });

  it("follows the reminder setting", () => {
    expect(meScreenView({ ...DAN, reminder: { enabled: false, hour: 7 } }).reminder).toEqual({ on: false, time: "7:00 AM" });
  });

  it("keeps the old heading and takes the avatar letter from the email before a profile exists", () => {
    const view = meScreenView({ ...DAN, name: null, email: "mai@example.com", profile: null });
    expect(view.name).toBe("Your account");
    expect(view.initial).toBe("M");
    expect(view.profile).toEqual({ work: "", audience: "", goal: "" });
  });

  it("has no Pro line for an account that is not on Pro", () => {
    const free = meScreenView({
      ...DAN,
      membership: { is_pro: false, pro_until: null, source: null, polar_customer: false },
      storage: { used_bytes: 278_314_285, quota_bytes: 1_073_741_824 },
    });
    expect(free.proUntil).toBeNull();
    expect(free.portal).toBe(false);
    expect(free.storage).toEqual({ label: "265.4 MB of 1 GB", percent: 26 });

    const lapsed = meScreenView({ ...DAN, membership: { ...DAN.membership, is_pro: false } });
    expect(lapsed.proUntil).toBeNull();
  });

  it("links Manage to Pro when the account has no Polar customer", () => {
    expect(meScreenView({ ...DAN, membership: { ...DAN.membership, source: "sepay", polar_customer: false } }).portal).toBe(false);
  });
});

describe("storagePercent", () => {
  it("rounds the share of the quota to whole percent", () => {
    expect(storagePercent(327_155_713, 53_687_091_200)).toBe(1);
    expect(storagePercent(512, 1024)).toBe(50);
    expect(storagePercent(1, 1024)).toBe(0);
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
