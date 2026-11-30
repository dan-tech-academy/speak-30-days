import { describe, expect, it } from "vitest";
import { activeJourneyLimit, canStartJourney, isPro, polarProUntilFromStatus, proSource, proUntil } from "./entitlements";

describe("journey limit", () => {
  const free = { polar_pro_until: null, sepay_pro_until: null };
  const pro = { polar_pro_until: 5_000, sepay_pro_until: null };

  it("lets Free run one journey at a time", () => {
    expect(activeJourneyLimit(free, 1_000)).toBe(1);
    expect(canStartJourney(free, 0, 1_000)).toBe(true);
    expect(canStartJourney(free, 1, 1_000)).toBe(false);
  });

  it("lets Pro run any number of journeys", () => {
    expect(activeJourneyLimit(pro, 1_000)).toBe(Number.POSITIVE_INFINITY);
    expect(canStartJourney(pro, 1, 1_000)).toBe(true);
    expect(canStartJourney(pro, 25, 1_000)).toBe(true);
  });

  it("falls back to the Free limit when Pro has ended", () => {
    expect(canStartJourney(pro, 1, 5_000)).toBe(false);
    expect(canStartJourney(pro, 0, 5_000)).toBe(true);
  });
});

describe("Pro entitlements", () => {
  it("uses the later of the Polar and SePay periods", () => {
    expect(proUntil({ polar_pro_until: 2_000, sepay_pro_until: 3_000 })).toBe(3_000);
    expect(proUntil({ polar_pro_until: null, sepay_pro_until: null })).toBeNull();
    expect(isPro({ polar_pro_until: 2_000, sepay_pro_until: 3_000 }, 2_999)).toBe(true);
    expect(isPro({ polar_pro_until: 2_000, sepay_pro_until: 3_000 }, 3_000)).toBe(false);
    expect(proSource({ polar_pro_until: 2_000, sepay_pro_until: 3_000 }, 1_999)).toBe("polar+sepay");
    expect(proSource({ polar_pro_until: 2_000, sepay_pro_until: 1_000 }, 1_999)).toBe("polar");
  });

  it("grants a one-day period-end grace only to active or trialing subscriptions", () => {
    const now = Date.parse("2027-01-01T00:00:00Z");
    const end = Date.parse("2027-02-01T00:00:00Z");
    expect(polarProUntilFromStatus("active", end, now)).toBe(end + 86_400_000);
    expect(polarProUntilFromStatus("active", end / 1000, now)).toBe(end + 86_400_000);
    expect(polarProUntilFromStatus("trialing", new Date(end).toISOString(), now)).toBe(end + 86_400_000);
    expect(polarProUntilFromStatus("canceled", end, now)).toBe(now);
    expect(polarProUntilFromStatus("active", "invalid", now)).toBe(now);
  });
});
