import { polarApiConfig } from "@/lib/billing/config";
import { createPolarCustomerSession } from "@/lib/polar/client";
import { appEnv, getUserFromRequest, json } from "@/lib/server";

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  if (!user.polar_customer_id) return json({ error: "polar_customer_not_found" }, 404);
  const config = polarApiConfig(appEnv());
  if (!config) return json({ error: "polar_unavailable" }, 503);

  try {
    const url = await createPolarCustomerSession(config, user.id);
    return json({ url });
  } catch (error) {
    console.error("Polar customer session creation failed", error);
    return json({ error: "polar_portal_failed" }, 502);
  }
}
