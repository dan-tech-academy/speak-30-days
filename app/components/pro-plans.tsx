"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { BillingPlan } from "@/lib/billing/plans";
import { Chip } from "./ui/chip";
import { Seg } from "./ui/seg";
import { Swap } from "./ui/swap";
import { openPolarPortal, signInAndReturn, startPolarCheckout } from "./pro-billing";
import { polarCheckoutConfirmed, type PolarStatus, type ProPlanCopy } from "./pro-view";

// After a card checkout, Polar's webhook turns Pro on; the old billing page waited for it this long.
const POLAR_CONFIRM_INTERVAL_MS = 5_000;
const POLAR_CONFIRM_ATTEMPTS = 24;

type ProPeriodValue = {
  plan: BillingPlan;
  setPlan: (plan: BillingPlan) => void;
  goPro: () => void;
  plans: Record<BillingPlan, ProPlanCopy>;
  savingsPercent: number;
  vietqr: boolean;
};

const ProPeriodContext = createContext<ProPeriodValue | null>(null);

function useProPeriod(): ProPeriodValue {
  const value = useContext(ProPeriodContext);
  if (!value) throw new Error("The Pro price and actions must be used within ProPeriod");
  return value;
}

/**
 * Holds the billing period that both sizes of the Pro screen show, so a resize keeps the choice. It adds
 * no element. "Go Pro" starts a Polar card checkout for the chosen period. After Polar's checkout the
 * window comes back with `polarReturn`: the screen waits for Pro to turn on, then shows it on Me.
 */
export function ProPeriod({
  plans,
  savingsPercent,
  vietqr,
  polarReturn,
  children,
}: {
  plans: Record<BillingPlan, ProPlanCopy>;
  savingsPercent: number;
  vietqr: boolean;
  /** The window came back from a Polar checkout: wait for Pro, then show it on Me. */
  polarReturn: boolean;
  children: ReactNode;
}) {
  const [plan, setPlan] = useState<BillingPlan>("yearly");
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
          // A full load: the app bar's Pro chip comes from the root layout, which a client-side
          // navigation keeps as it was before the payment.
          window.location.replace("/me");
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
  }, [polarReturn]);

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
    <ProPeriodContext.Provider value={{ plan, setPlan, goPro: () => void goPro(), plans, savingsPercent, vietqr }}>
      {children}
    </ProPeriodContext.Provider>
  );
}

/**
 * The period switch and the price card, with the VietQR price where VietQR is offered. The phone draws
 * the price at 52px in a card padded 22px by 20px; the large screen at its `pv-price` size in a card
 * padded 24px.
 */
export function ProPrice({ size }: { size: "phone" | "desk" }) {
  const { plan, setPlan, plans, savingsPercent, vietqr } = useProPeriod();
  const yearly = plan === "yearly";
  const desk = size === "desk";
  return (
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
      <div className="card stack" style={{ "--gap": "6px", padding: desk ? "24px" : "22px 20px" }}>
        <p className="row is-base" style={{ "--gap": desk ? "12px" : "10px" }}>
          <Swap
            className={desk ? "num pv-price" : "num"}
            style={desk ? undefined : { fontSize: "52px" }}
            showFirst={yearly}
            first={plans.yearly.price}
            second={plans.monthly.price}
          />
          <Swap className="muted" showFirst={yearly} first={plans.yearly.period} second={plans.monthly.period} />
        </p>
        {vietqr && <Swap as="p" className="muted" showFirst={yearly} first={plans.yearly.vietqr} second={plans.monthly.vietqr} />}
      </div>
    </section>
  );
}

/** "Go Pro", "Pay by VietQR" where VietQR is offered, and the terms of the chosen period. */
export function ProActions() {
  const { plan, goPro, plans, vietqr } = useProPeriod();
  return (
    <div className="stack" style={{ "--gap": "14px" }}>
      <div className="stack" style={{ "--gap": "10px" }}>
        <button className="btn btn-air btn-lg btn-block" type="button" onClick={goPro}>Go Pro</button>
        {vietqr && <Link className="btn btn-line btn-lg btn-block" href={`/pro/vietqr?plan=${plan}`}>Pay by VietQR</Link>}
      </div>
      <div className="notice">
        <Swap showFirst={plan === "yearly"} first={plans.yearly.terms} second={plans.monthly.terms} />
      </div>
    </div>
  );
}
