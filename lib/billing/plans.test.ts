import { describe, expect, it } from "vitest";
import { FREE_COACHING_PER_WEEK, FREE_QUOTA_BYTES, PLANS, PRO_QUOTA_BYTES, isBillingPlan } from "./plans";

describe("billing plans", () => {
  it("keeps product prices and periods in one source of truth", () => {
    expect(PLANS).toEqual({
      monthly: { usd: 19, vnd: 299_000, months: 1 },
      yearly: { usd: 99, vnd: 1_499_000, months: 12 },
    });
    expect(FREE_QUOTA_BYTES).toBe(1_073_741_824);
    expect(PRO_QUOTA_BYTES).toBe(53_687_091_200);
    expect(FREE_COACHING_PER_WEEK).toBe(3);
  });

  it("validates only supported billing plans", () => {
    expect(isBillingPlan("monthly")).toBe(true);
    expect(isBillingPlan("yearly")).toBe(true);
    expect(isBillingPlan("annual")).toBe(false);
    expect(isBillingPlan(null)).toBe(false);
  });
});
