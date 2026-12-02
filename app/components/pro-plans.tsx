"use client";

import Link from "./ui/link";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { BillingPlan } from "@/lib/billing/plans";
import { Chip } from "./ui/chip";
import { ErrorLine } from "./ui/error-line";
import { Seg } from "./ui/seg";
import { Swap } from "./ui/swap";
import { openPolarPortal, signInAndReturn, startPolarCheckout } from "./pro-billing";
import { polarCheckoutConfirmed, withoutPortalFailure, type PolarStatus, type ProPlanCopy } from "./pro-view";

// After a card checkout, Polar's webhook turns Pro on; the old billing page waited for it this long.
const POLAR_CONFIRM_INTERVAL_MS = 5_000;
const POLAR_CONFIRM_ATTEMPTS = 24;

// ProError's line above "Go Pro"; the no-break spaces keep "try again" on one line.
const NOT_OPENED = "We couldn’t open the payment page. Check your connection, then try again.";

type ProPeriodValue = {
  plan: BillingPlan;
  setPlan: (plan: BillingPlan) => void;
  goPro: () => void;
  /**
   * "Go Pro" is at work: its checkout or the billing portal is opening (until the window has left), or
   * the screen is waiting for a card payment to be confirmed after a return from Polar.
   */
  busy: boolean;
  /**
   * How many times the card checkout or the billing portal could not open; 0 draws no line. The line
   * is keyed by it, so a failed retry draws it afresh and a screen reader announces it again.
   */
  failures: number;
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
 * no element. "Go Pro" starts a Polar card checkout for the chosen period; a card subscriber goes to the
 * billing portal instead. When either cannot open, both sizes show ProError's line above "Go Pro". After
 * Polar's checkout the window comes back with `polarReturn`: the screen waits for Pro to turn on, with
 * "Go Pro" busy all the while, then shows it on Me.
 */
export function ProPeriod({
  plans,
  savingsPercent,
  vietqr,
  polarReturn,
  portalFailed,
  children,
}: {
  plans: Record<BillingPlan, ProPlanCopy>;
  savingsPercent: number;
  vietqr: boolean;
  /** The window came back from a Polar checkout: wait for Pro, then show it on Me. */
  polarReturn: boolean;
  /**
   * "Manage" on Me could not open the billing portal: the line shows at once, and the query that says
   * so leaves the address, so a reload or a new visit does not show it again. Back and Forward bring
   * the screen back as it was, line included, as the router restores its history entries.
   */
  portalFailed: boolean;
  children: ReactNode;
}) {
  const [plan, setPlan] = useState<BillingPlan>("yearly");
  const [failures, setFailures] = useState(portalFailed ? 1 : 0);
  const checkingOut = useRef(false);
  // The checkout or the portal is opening; it stays set while the window leaves for it.
  const [opening, setOpening] = useState(false);
  // The checks after a return from Polar ran out without seeing Pro; until then the payment is being confirmed.
  const [checksOver, setChecksOver] = useState(false);
  const confirming = polarReturn && !checksOver;

  useEffect(() => {
    if (!portalFailed) return;
    const address = withoutPortalFailure(window.location.href);
    // The router keeps its own history state through this call, as with Next.js.
    if (address !== null) window.history.replaceState(null, "", address);
  }, [portalFailed]);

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
      if (!active) return;
      if (attempts < POLAR_CONFIRM_ATTEMPTS) timer = window.setTimeout(() => void check(), POLAR_CONFIRM_INTERVAL_MS);
      else setChecksOver(true);
    };
    void check();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [polarReturn]);

  async function goPro() {
    // While a card payment is being confirmed, another checkout would ask for a second one.
    if (checkingOut.current || confirming) return;
    checkingOut.current = true;
    setOpening(true);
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
    if (!leaving) {
      checkingOut.current = false;
      setOpening(false);
      setFailures((count) => count + 1);
    }
  }

  return (
    <ProPeriodContext.Provider value={{ plan, setPlan, goPro: () => void goPro(), busy: opening || confirming, failures, plans, savingsPercent, vietqr }}>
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
      <div className="card stack pr-price" style={{ "--gap": "6px", padding: desk ? "24px" : "22px 20px" }}>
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

/**
 * "Go Pro", "Pay by VietQR" where VietQR is offered, and the terms of the chosen period, with ProError's
 * line above them when the payment page could not open.
 */
export function ProActions() {
  const { plan, goPro, busy, failures, plans, vietqr } = useProPeriod();
  return (
    <div className="stack" style={{ "--gap": "14px" }}>
      {failures > 0 && <ErrorLine key={failures}>{NOT_OPENED}</ErrorLine>}
      <div className="stack" style={{ "--gap": "10px" }}>
        <button className="btn btn-air btn-lg btn-block m-sheen" type="button" aria-busy={busy || undefined} onClick={goPro}>Go Pro</button>
        {vietqr && <Link className="btn btn-line btn-lg btn-block" href={`/pro/vietqr?plan=${plan}`}>Pay by VietQR</Link>}
      </div>
      <div className="notice">
        <Swap showFirst={plan === "yearly"} first={plans.yearly.terms} second={plans.monthly.terms} />
      </div>
    </div>
  );
}
