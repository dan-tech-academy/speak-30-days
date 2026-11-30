import { FREE_ACTIVE_JOURNEYS, type BillingPlan } from "./billing/plans";

export type EntitledUser = {
  polar_pro_until: number | null;
  sepay_pro_until: number | null;
};

export function proUntil(user: EntitledUser): number | null {
  const latest = Math.max(user.polar_pro_until ?? 0, user.sepay_pro_until ?? 0);
  return latest > 0 ? latest : null;
}

export function isPro(user: EntitledUser, now = Date.now()): boolean {
  return (proUntil(user) ?? 0) > now;
}

/** Journeys the account may run at the same time: one on Free, unlimited on Pro. */
export function activeJourneyLimit(user: EntitledUser, now = Date.now()): number {
  return isPro(user, now) ? Number.POSITIVE_INFINITY : FREE_ACTIVE_JOURNEYS;
}

/** Whether the account may start another journey while `activeJourneys` are running. */
export function canStartJourney(user: EntitledUser, activeJourneys: number, now = Date.now()): boolean {
  return activeJourneys < activeJourneyLimit(user, now);
}

export function proSource(user: EntitledUser, now = Date.now()): "polar" | "sepay" | "polar+sepay" | null {
  if (!isPro(user, now)) return null;
  const polar = (user.polar_pro_until ?? 0) > now;
  const sepay = (user.sepay_pro_until ?? 0) > now;
  if (polar && sepay) return "polar+sepay";
  return polar ? "polar" : "sepay";
}

export function polarProUntilFromStatus(
  status: string,
  currentPeriodEnd: string | number | null | undefined,
  now: number,
): number {
  if (status !== "active" && status !== "trialing") return now;
  const rawEnd = typeof currentPeriodEnd === "number" ? currentPeriodEnd : Date.parse(currentPeriodEnd ?? "");
  const end = typeof currentPeriodEnd === "number" && rawEnd < 100_000_000_000 ? rawEnd * 1000 : rawEnd;
  if (!Number.isFinite(end)) return now;
  return end + 24 * 60 * 60 * 1000;
}

export function planMonths(plan: BillingPlan): number {
  return plan === "monthly" ? 1 : 12;
}
