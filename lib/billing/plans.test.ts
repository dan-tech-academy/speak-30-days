import { describe, expect, it } from "vitest";
import {
  FREE_ACTIVE_JOURNEYS, FREE_AI_RECORDINGS, FREE_QUOTA_BYTES, PLANS, PRO_QUOTA_BYTES, formatUsd, formatVnd, isBillingPlan, isUnlimitedQuota,
  yearlySavingsPercent,
} from "./plans";

describe("billing plans", () => {
  it("keeps product prices and periods in one source of truth", () => {
    expect(PLANS).toEqual({
      monthly: { usd: 19, vnd: 500_000, months: 1 },
      yearly: { usd: 99, vnd: 2_499_000, months: 12 },
    });
    expect(FREE_QUOTA_BYTES).toBe(104_857_600);
    expect(PRO_QUOTA_BYTES).toBe(Number.MAX_SAFE_INTEGER);
    expect(FREE_AI_RECORDINGS).toBe(1);
    expect(FREE_ACTIVE_JOURNEYS).toBe(1);
  });

  it("treats only Pro's quota as unlimited", () => {
    expect(isUnlimitedQuota(PRO_QUOTA_BYTES)).toBe(true);
    expect(isUnlimitedQuota(FREE_QUOTA_BYTES)).toBe(false);
    expect(isUnlimitedQuota(53_687_091_200)).toBe(false);
  });

  it("writes dong amounts as the design does", () => {
    expect(formatVnd(500_000)).toBe("500,000₫");
    expect(formatVnd(2_499_000)).toBe("2,499,000₫");
  });

  it("shows prices and yearly savings consistently in both currencies", () => {
    expect(formatUsd(19)).toBe("$19");
    expect(formatUsd(11.9)).toBe("$11.90");
    expect(formatUsd(99)).toBe("$99");
    expect(yearlySavingsPercent("usd")).toBe(57);
    expect(yearlySavingsPercent("vnd")).toBe(58);
  });

  it("validates only supported billing plans", () => {
    expect(isBillingPlan("monthly")).toBe(true);
    expect(isBillingPlan("yearly")).toBe(true);
    expect(isBillingPlan("annual")).toBe(false);
    expect(isBillingPlan(null)).toBe(false);
  });
});
