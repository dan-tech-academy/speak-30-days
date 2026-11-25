import { isBillingPlan } from "@/lib/billing/plans";
import { polarCheckoutConfig } from "@/lib/billing/config";
import { createPolarCheckout } from "@/lib/polar/client";
import { appEnv, getUserFromRequest, json } from "@/lib/server";

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const config = polarCheckoutConfig(appEnv());
  if (!config) return json({ error: "polar_unavailable" }, 503);

  const body = await request.json().catch(() => null) as { plan?: unknown } | null;
  const plan = body?.plan;
  if (!isBillingPlan(plan)) return json({ error: "invalid_plan" }, 400);
  if (user.polar_subscription_id && (user.polar_pro_until ?? 0) > Date.now()) {
    return json({ error: "polar_subscription_active", manage_url: "/billing" }, 409);
  }

  try {
    const url = await createPolarCheckout(config, {
      productId: config.products[plan],
      customerEmail: user.email,
      userId: user.id,
      plan,
      successUrl: `${new URL(request.url).origin}/billing?provider=polar&checkout_id={CHECKOUT_ID}`,
    });
    return json({ url });
  } catch (error) {
    console.error("Polar checkout creation failed", error);
    return json({ error: "polar_checkout_failed" }, 502);
  }
}
