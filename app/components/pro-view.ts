import type { ProView } from "@/lib/journeys";
import { PLANS, formatUsd, formatVnd, isBillingPlan, type BillingPlan } from "@/lib/billing/plans";

/** The copy of one billing period on the Pro screen, as the period switch shows it. */
export type ProPlanCopy = {
  /** "$99". */
  price: string;
  /** "a year". */
  period: string;
  /** "or 2,499,000₫ by VietQR". */
  vietqr: string;
  /** "Renews every year. Cancel any time.", plus the VietQR sentence where VietQR is offered. */
  terms: string;
};

const PERIOD: Record<BillingPlan, { label: string; noun: string }> = {
  monthly: { label: "a month", noun: "month" },
  yearly: { label: "a year", noun: "year" },
};

/** The copy of both periods; `vietqr` adds the prepaid sentence to the terms, as ProVietnam does. */
export function proPlanCopy(prices: ProView["prices"], vietqr: boolean): Record<BillingPlan, ProPlanCopy> {
  const prepaid = vietqr ? " VietQR is prepaid and never renews." : "";
  const copy = (plan: BillingPlan): ProPlanCopy => ({
    price: formatUsd(prices[plan].usd),
    period: PERIOD[plan].label,
    vietqr: `or ${formatVnd(prices[plan].vnd)} by VietQR`,
    terms: `Renews every ${PERIOD[plan].noun}. Cancel any time.${prepaid}`,
  });
  return { monthly: copy("monthly"), yearly: copy("yearly") };
}

/**
 * Whether the screen offers VietQR: to visitors in Vietnam when SePay is configured, and not while a
 * card subscription is in force, because the order route refuses VietQR then.
 */
export function vietQrShown(view: Pick<ProView, "vietqr" | "membership">): boolean {
  return view.vietqr && !view.membership?.polar_subscription_active;
}

/** "Pro for 12 months", "Pro for 1 month". */
export function vietQrTerm(plan: BillingPlan): string {
  const months = PLANS[plan].months;
  return `Pro for ${months} ${months === 1 ? "month" : "months"}`;
}

type QueryValue = string | string[] | undefined;

function firstValue(value: QueryValue): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** The billing period named in a query, or null when it names none. */
export function planFromQuery(value: QueryValue): BillingPlan | null {
  const plan = firstValue(value);
  return isBillingPlan(plan) ? plan : null;
}

/**
 * Where an old /billing address now leads: the VietQR payment it asked for, the Pro screen waiting for
 * a card payment to be confirmed (Polar's checkout returns to /billing?provider=polar), or Pro.
 */
export function legacyBillingPath(query: Record<string, QueryValue>): string {
  const plan = planFromQuery(query.plan);
  if (firstValue(query.pay) === "sepay" && plan) return `/pro/vietqr?plan=${plan}`;
  if (firstValue(query.provider) === "polar") return "/pro?provider=polar";
  return "/pro";
}

// "Manage" on Me sends the person here with this query when the billing portal cannot open.
const PORTAL_FAILED_KEY = "portal";
const PORTAL_FAILED_VALUE = "failed";

/** Where "Manage" on Me goes when the billing portal cannot open: Pro, which shows ProError's line. */
export const PRO_AFTER_PORTAL_FAILURE = `/pro?${PORTAL_FAILED_KEY}=${PORTAL_FAILED_VALUE}`;

/** Whether Pro's query says that the billing portal could not open. */
export function portalFailedFromQuery(query: Record<string, QueryValue>): boolean {
  return firstValue(query[PORTAL_FAILED_KEY]) === PORTAL_FAILED_VALUE;
}

/**
 * The address without the portal failure, path and the rest of the query kept, so the line shows once:
 * a reload or a new visit opens Pro without it. Null when the address does not carry it.
 */
export function withoutPortalFailure(href: string): string | null {
  const url = new URL(href);
  if (!url.searchParams.has(PORTAL_FAILED_KEY)) return null;
  url.searchParams.delete(PORTAL_FAILED_KEY);
  return `${url.pathname}${url.search}${url.hash}`;
}

/** The fields of GET /api/me that tell whether a card payment has gone through. */
export type PolarStatus = {
  polar_subscription_id?: string | null;
  polar_pro_until?: number | null;
  pro_source?: string | null;
};

/** Whether Polar has confirmed a card subscription, as the old billing page decided it. */
export function polarCheckoutConfirmed(user: PolarStatus, now: number): boolean {
  const subscribed = Boolean(user.polar_subscription_id) && (user.polar_pro_until ?? 0) > now;
  return subscribed || Boolean(user.pro_source?.includes("polar"));
}
