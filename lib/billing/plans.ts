export const PLANS = {
  monthly: { usd: 19, vnd: 299_000, months: 1 },
  yearly: { usd: 99, vnd: 1_499_000, months: 12 },
} as const;

export const FREE_QUOTA_BYTES = 1_073_741_824;
export const PRO_QUOTA_BYTES = 53_687_091_200;
export const FREE_COACHING_PER_WEEK = 3;

export type BillingPlan = keyof typeof PLANS;

export function isBillingPlan(value: unknown): value is BillingPlan {
  return value === "monthly" || value === "yearly";
}
