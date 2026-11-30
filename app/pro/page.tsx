import type { Metadata } from "next";
import { headers } from "next/headers";
import { loadPro } from "@/lib/journeys";
import { requireCurrentUser } from "@/lib/server";
import { ProScreen } from "../components/pro-screen";
import { portalFailedFromQuery, proPlanCopy, vietQrShown } from "../components/pro-view";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Upgrade to Pro" };

type ProPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ProPage({ searchParams }: ProPageProps) {
  const query = await searchParams;
  // Polar's checkout comes back here (through /billing) with provider=polar.
  const polarReturn = query.provider === "polar";
  const user = await requireCurrentUser(polarReturn ? "/pro?provider=polar" : "/pro");
  const view = loadPro(user, await headers());
  const vietqr = vietQrShown(view);
  return (
    <ProScreen
      plans={proPlanCopy(view.prices, vietqr)}
      savingsPercent={view.yearly_savings_percent}
      vietqr={vietqr}
      polarReturn={polarReturn}
      // "Manage" on Me comes here when the billing portal could not open.
      portalFailed={portalFailedFromQuery(query)}
    />
  );
}
