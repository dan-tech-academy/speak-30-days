import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { formatVnd } from "@/lib/billing/plans";
import { loadPro } from "@/lib/journeys";
import { requireCurrentUser } from "@/lib/server";
import { VietQrScreen } from "../../components/vietqr-screen";
import { planFromQuery, vietQrShown, vietQrTerm } from "../../components/pro-view";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pay by VietQR" };

type VietQrPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function VietQrPage({ searchParams }: VietQrPageProps) {
  // The period comes from the switch on Pro; without one, Pro is where it is chosen.
  const plan = planFromQuery((await searchParams).plan);
  if (!plan) redirect("/pro");
  const user = await requireCurrentUser(`/pro/vietqr?plan=${plan}`);
  const view = loadPro(user, await headers());
  // VietQR is for visitors in Vietnam only, and the order route refuses it during a card subscription.
  if (!vietQrShown(view)) redirect("/pro");
  return <VietQrScreen plan={plan} amount={formatVnd(view.prices[plan].vnd)} term={vietQrTerm(plan)} />;
}
