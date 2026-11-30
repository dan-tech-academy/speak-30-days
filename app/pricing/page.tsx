import { headers } from "next/headers";
import { Pricing } from "@/app/components/pricing";
import { loadPro } from "@/lib/journeys";
import { getCurrentUser } from "@/lib/server";

// The page depends on the visitor's country (VietQR for Vietnam only) and on the session.
export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const user = await getCurrentUser();
  return <Pricing view={loadPro(user, await headers())} />;
}
