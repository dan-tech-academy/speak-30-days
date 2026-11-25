import { Pricing } from "@/app/components/pricing";
import { polarCheckoutConfig, sepayConfig } from "@/lib/billing/config";
import { appEnv } from "@/lib/server";

export const dynamic = "force-dynamic";

export default function PricingPage() {
  const env = appEnv();
  return (
    <Pricing
      polarEnabled={Boolean(polarCheckoutConfig(env))}
      sepayEnabled={Boolean(sepayConfig(env))}
      mediaAvailable={Boolean(env.MEDIA_WORKFLOW)}
    />
  );
}
