"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { BillingPlan } from "@/lib/billing/plans";
import { Chip } from "./ui/chip";
import { Seg } from "./ui/seg";
import { Swap } from "./ui/swap";
import { openPolarPortal, signInAndReturn, startPolarCheckout } from "./pro-billing";
import { polarCheckoutConfirmed, type PolarStatus, type ProPlanCopy } from "./pro-view";

// After a card checkout, Polar's webhook turns Pro on; the old billing page waited for it this long.
const POLAR_CONFIRM_INTERVAL_MS = 5_000;
const POLAR_CONFIRM_ATTEMPTS = 24;

/**
 * The part of the Pro screen that follows the period switch: the switch, the price, the comparison
 * passed in by the screen, the actions and the terms. "Go Pro" starts a Polar card checkout for the
 * chosen period; "Pay by VietQR" is there only when the screen offers VietQR.
 */
export function ProPlans({
  plans,
  savingsPercent,
  vietqr,
  polarReturn,
  comparison,
}: {
  plans: Record<BillingPlan, ProPlanCopy>;
  savingsPercent: number;
  vietqr: boolean;
  /** The window came back from a Polar checkout: wait for Pro, then show it on Me. */
  polarReturn: boolean;
  comparison: ReactNode;
}) {
  const router = useRouter();
  const [plan, setPlan] = useState<BillingPlan>("yearly");
  const yearly = plan === "yearly";
  const checkingOut = useRef(false);

  useEffect(() => {
    if (!polarReturn) return;
    let active = true;
    let attempts = 0;
    let timer: number | undefined;
    const check = async () => {
      attempts += 1;
      try {
        const response = await fetch("/api/me", { cache: "no-store" });
        if (!response.ok) {
          // An unread body keeps the connection open between checks
          await response.body?.cancel();
          throw new Error(`The account route answered ${response.status}`);
        }
        const data = (await response.json()) as { user?: PolarStatus };
        if (active && data.user && polarCheckoutConfirmed(data.user, Date.now())) {
          router.replace("/me");
          return;
        }
      } catch (error) {
        console.error("Could not check the card payment", error);
      }
      if (active && attempts < POLAR_CONFIRM_ATTEMPTS) timer = window.setTimeout(() => void check(), POLAR_CONFIRM_INTERVAL_MS);
    };
    void check();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [polarReturn, router]);

  async function goPro() {
    if (checkingOut.current) return;
    checkingOut.current = true;
    let leaving = false;
    switch (await startPolarCheckout(plan)) {
      case "redirecting":
        leaving = true;
        break;
      case "signed_out":
        signInAndReturn("/pro");
        leaving = true;
        break;
      case "subscribed":
        leaving = await openPolarPortal();
        break;
      case "failed":
        break;
    }
    // While the window leaves for Polar or for sign-in, another click would send a second request.
    if (!leaving) checkingOut.current = false;
  }

  return (
    <>
      <section className="stack" style={{ "--gap": "10px" }} aria-label="Pro price">
        <Seg
          options={[
            { value: "monthly", label: "Monthly" },
            { value: "yearly", label: <>Yearly<Chip tone="accent">{`Save ${savingsPercent}%`}</Chip></> },
          ]}
          value={plan}
          onChange={setPlan}
          slide="2-3"
          label="Billing period"
        />
        <div className="card stack" style={{ "--gap": "6px", padding: "22px 20px" }}>
          <p className="row is-base" style={{ "--gap": "10px" }}>
            <Swap className="num" style={{ fontSize: "52px" }} showFirst={yearly} first={plans.yearly.price} second={plans.monthly.price} />
            <Swap className="muted" showFirst={yearly} first={plans.yearly.period} second={plans.monthly.period} />
          </p>
          {vietqr && <Swap as="p" className="muted" showFirst={yearly} first={plans.yearly.vietqr} second={plans.monthly.vietqr} />}
        </div>
      </section>

      {comparison}

      <div className="stack" style={{ "--gap": "14px" }}>
        <div className="stack" style={{ "--gap": "10px" }}>
          <button className="btn btn-air btn-lg btn-block" type="button" onClick={() => void goPro()}>Go Pro</button>
          {vietqr && <Link className="btn btn-line btn-lg btn-block" href={`/pro/vietqr?plan=${plan}`}>Pay by VietQR</Link>}
        </div>
        <div className="notice">
          <Swap showFirst={yearly} first={plans.yearly.terms} second={plans.monthly.terms} />
        </div>
      </div>
    </>
  );
}
