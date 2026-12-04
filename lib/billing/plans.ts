export const PLANS = {
  monthly: { usd: 19, vnd: 500_000, months: 1 },
  yearly: { usd: 99, vnd: 2_499_000, months: 12 },
} as const;

/** Free accounts store 100 MB (binary megabytes, as formatBytes prints them). */
export const FREE_QUOTA_BYTES = 104_857_600;
/**
 * Pro has no storage limit. Its quota is the largest exact integer, which no account reaches, so every
 * quota check passes, and lib/server.ts still raises a Pro account's stored quota to it.
 */
export const PRO_QUOTA_BYTES = Number.MAX_SAFE_INTEGER;
/** Free accounts get AI feedback (transcription, metrics and coaching) on this many recordings, lifetime. */
export const FREE_AI_RECORDINGS = 1;
/** Free accounts run this many journeys at a time; Pro runs any number. */
export const FREE_ACTIVE_JOURNEYS = 1;

export type BillingPlan = keyof typeof PLANS;

export function isBillingPlan(value: unknown): value is BillingPlan {
  return value === "monthly" || value === "yearly";
}

/** Whether a quota is Pro's, which has no limit to show. */
export function isUnlimitedQuota(quotaBytes: number): boolean {
  return quotaBytes >= PRO_QUOTA_BYTES;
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
