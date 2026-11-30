import { redirect } from "next/navigation";
import { legacyBillingPath } from "../components/pro-view";

type BillingPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * The billing page is now Pro. Old links keep working: a VietQR payment opens the VietQR screen, and
 * Polar's checkout, which returns to /billing?provider=polar, opens Pro waiting for the payment.
 */
export default async function BillingPage({ searchParams }: BillingPageProps): Promise<never> {
  redirect(legacyBillingPath(await searchParams));
}
