import type { Metadata } from "next";
import { Billing } from "@/app/components/billing";
import { polarApiConfig, polarCheckoutConfig, sepayConfig } from "@/lib/billing/config";
import { isBillingPlan } from "@/lib/billing/plans";
import { isPro, proSource, proUntil } from "@/lib/entitlements";
import { appEnv, requireCurrentUser } from "@/lib/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Billing — Speak 30 Days" };

type BillingPageProps = {
  searchParams: Promise<{ pay?: string; plan?: string; provider?: string; checkout_id?: string }>;
};

export default async function BillingPage({ searchParams }: BillingPageProps) {
  const query = await searchParams;
  const returnParams = new URLSearchParams();
  if (query.pay === "sepay") {
    returnParams.set("pay", "sepay");
    if (isBillingPlan(query.plan)) returnParams.set("plan", query.plan);
  }
  if (query.provider === "polar") {
    returnParams.set("provider", "polar");
    if (query.checkout_id) returnParams.set("checkout_id", query.checkout_id);
  }
  const returnQuery = returnParams.toString();
  const nextPath = `/billing${returnQuery ? `?${returnQuery}` : ""}`;
  const user = await requireCurrentUser(nextPath);
  const env = appEnv();
  return <Billing
    initialUser={{
      email: user.email,
      isPro: isPro(user),
      proUntil: proUntil(user),
      proSource: proSource(user),
      polarCustomerId: user.polar_customer_id,
      polarSubscriptionActive: Boolean(user.polar_subscription_id && (user.polar_pro_until ?? 0) > Date.now()),
    }}
    polarEnabled={Boolean(polarCheckoutConfig(env))}
    portalEnabled={Boolean(polarApiConfig(env))}
    sepayEnabled={Boolean(sepayConfig(env))}
    initialPlan={isBillingPlan(query.plan) ? query.plan : "monthly"}
    initialSePay={query.pay === "sepay"}
    polarReturn={query.provider === "polar"}
    timezone={user.timezone}
  />;
}
