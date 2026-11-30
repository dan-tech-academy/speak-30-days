export const PLANS = {
  monthly: { usd: 19, vnd: 500_000, months: 1 },
  yearly: { usd: 99, vnd: 2_499_000, months: 12 },
} as const;

export const FREE_QUOTA_BYTES = 1_073_741_824;
export const PRO_QUOTA_BYTES = 53_687_091_200;
/** Free accounts get AI feedback (transcription, metrics and coaching) on this many recordings, lifetime. */
export const FREE_AI_RECORDINGS = 1;
/** Free accounts run this many journeys at a time; Pro runs any number. */
export const FREE_ACTIVE_JOURNEYS = 1;

export type BillingPlan = keyof typeof PLANS;

export function isBillingPlan(value: unknown): value is BillingPlan {
  return value === "monthly" || value === "yearly";
}

/** Percentage saved by paying yearly instead of twelve monthly payments, per currency. */
export function yearlySavingsPercent(currency: "usd" | "vnd"): number {
  return Math.round((1 - PLANS.yearly[currency] / (PLANS.monthly[currency] * 12)) * 100);
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

/** "2,499,000₫". */
export function formatVnd(amount: number): string {
  return `${amount.toLocaleString("en-US")}₫`;
}
