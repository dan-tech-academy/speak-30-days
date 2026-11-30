import type { BillingPlan } from "@/lib/billing/plans";

/* Browser calls to the billing routes, shared by the Me and Pro screens. None of them draws
   anything: a failure is logged and the screen stays as it is, because the design has no error
   state for these actions yet. */

/** The address from a billing response, accepted only as an https URL before the window goes there. */
function httpsUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

async function readObject(response: Response): Promise<Record<string, unknown> | null> {
  const data: unknown = await response.json().catch(() => null);
  return data !== null && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
}

/** Sends the window to sign in and come back to `path`, for a session that ended on the page. */
export function signInAndReturn(path: string): void {
  window.location.assign(`/login?next=${encodeURIComponent(path)}`);
}

/** Opens the Polar customer portal; resolves false, after logging why, when it cannot be opened. */
export async function openPolarPortal(): Promise<boolean> {
  try {
    const response = await fetch("/api/billing/polar/portal", { method: "POST" });
    const url = httpsUrl((await readObject(response))?.url);
    if (!response.ok || !url) throw new Error(`The portal route answered ${response.status}`);
    window.location.assign(url);
    return true;
  } catch (error) {
    console.error("Could not open the Polar customer portal", error);
    return false;
  }
}

/**
 * How a card checkout request ended: the window is on its way to Polar, a card subscription is
 * already in force (it is managed in the portal, not bought twice), the session has ended, or the
 * request failed.
 */
export type CheckoutResult = "redirecting" | "subscribed" | "signed_out" | "failed";

/** Asks Polar for a card checkout of `plan` and sends the window to it. */
export async function startPolarCheckout(plan: BillingPlan): Promise<CheckoutResult> {
  try {
    const response = await fetch("/api/billing/polar/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plan }),
    });
    if (response.status === 401) return "signed_out";
    if (response.status === 409) return "subscribed";
    const url = httpsUrl((await readObject(response))?.url);
    if (!response.ok || !url) throw new Error(`The checkout route answered ${response.status}`);
    window.location.assign(url);
    return "redirecting";
  } catch (error) {
    console.error("Could not start the Polar checkout", error);
    return "failed";
  }
}
