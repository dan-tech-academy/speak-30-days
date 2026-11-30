"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type MouseEvent } from "react";
import { formatUsd, formatVnd, type BillingPlan } from "@/lib/billing/plans";
import type { ProView } from "@/lib/journeys";
import { Seg } from "./ui/seg";
import { Swap } from "./ui/swap";
import { PlanList, startHref } from "./landing-shell";

const FREE_FEATURES = [
  "30, 60 or 90 days, a script every day",
  "Voice-following teleprompter",
  "AI coach on your first take",
  "Self-rating after every take",
  "Daily reminder and share card",
  "1 journey at a time",
  "1 GB storage",
];

const PRO_FEATURES = [
  "Everything in Free",
  "AI coach on every take",
  "Fillers and pauses marked on your video",
  "3 fixes with 2-minute drills",
  "Full progress charts",
  "Unlimited journeys",
  "50 GB storage",
];

/** The upgrade screen of the app, which also holds the membership of someone already on Pro. */
const PRO_SCREEN = "/pro";
const SIGN_IN_THEN_PRICING = `/login?next=${encodeURIComponent("/pricing")}`;

type CheckoutReply = { url?: unknown; manage_url?: unknown };

/** Whether the browser should handle a click itself (a new tab or window, a download). */
function opensElsewhere(event: MouseEvent<HTMLAnchorElement>): boolean {
  return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

/**
 * The headline with the period switch and the two plan tiles of the pricing page. The period
 * swaps the Pro price, its period, the VietQR amount and the terms in place.
 */
export function PricingPlans({ prices, savingsPercent, vietqr, signedIn }: {
  prices: ProView["prices"];
  savingsPercent: number;
  /** The visitor is in Vietnam and VietQR is configured. */
  vietqr: boolean;
  signedIn: boolean;
}) {
  const router = useRouter();
  const [period, setPeriod] = useState<BillingPlan>("yearly");
  const checkingOut = useRef(false);
  const yearly = period === "yearly";
  const prepaid = vietqr ? " VietQR is prepaid and never renews." : "";
  const vietQrScreen = `/pro/vietqr?plan=${period}`;

  // A visitor who is not signed in signs in first and comes back here. A signed-in person goes
  // straight to the card checkout of the chosen period, as the earlier pricing page did.
  async function goPro(event: MouseEvent<HTMLAnchorElement>) {
    if (!signedIn || opensElsewhere(event)) return;
    event.preventDefault();
    if (checkingOut.current) return;
    checkingOut.current = true;
    try {
      const response = await fetch("/api/billing/polar/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan: period }),
      });
      const reply = await response.json().catch(() => ({})) as CheckoutReply;
      if (response.ok && typeof reply.url === "string") {
        window.location.assign(reply.url);
        return;
      }
      if (response.status === 401) {
        router.push(SIGN_IN_THEN_PRICING);
      } else if (response.status === 409 && typeof reply.manage_url === "string") {
        // A card subscription is already running: its membership page manages it.
        router.push(reply.manage_url);
      } else {
        // The pricing artboard draws no error: the upgrade screen of the app takes over.
        console.error("Card checkout could not start", response.status);
        router.push(PRO_SCREEN);
      }
    } catch (error) {
      console.error("Card checkout could not start", error);
      router.push(PRO_SCREEN);
    } finally {
      checkingOut.current = false;
    }
  }

  return (
    <>
      <section className="w-hero" style={{ paddingBottom: "56px" }} aria-labelledby="pricing-title">
        <h1 id="pricing-title" className="display w-h1">Start free. <span className="w-tone">Go Pro when you're ready.</span></h1>
        <Seg
          options={[
            { value: "monthly", label: "Monthly" },
            { value: "yearly", label: <>Yearly<span className="chip chip-accent pc-save">{`Save ${savingsPercent}%`}</span></> },
          ]}
          value={period}
          onChange={setPeriod}
          slide="2-3"
          label="Billing period"
          style={{ width: "min(100%, 360px)", marginTop: "8px" }}
        />
      </section>

      <section className="w-plans" aria-label="The two plans">
        <article className="w-plan">
          <div className="row between is-base"><h2 className="display w-price">Free</h2><p className="display w-price">$0</p></div>
          <PlanList items={FREE_FEATURES} />
          <Link className="btn btn-air btn-lg" href={startHref(signedIn)} style={{ marginTop: "auto" }}>Start free</Link>
        </article>

        <article className="w-plan is-studio" style={{ background: "var(--bg)" }}>
          <div className="stack" style={{ "--gap": "6px" }}>
            <div className="row between is-base"><h2 className="display w-price">Pro</h2><Swap as="p" className="display w-price" style={{ justifyItems: "end" }} showFirst={yearly} first={formatUsd(prices.yearly.usd)} second={formatUsd(prices.monthly.usd)} /></div>
            <Swap as="p" className="muted" style={{ justifyItems: "end" }} showFirst={yearly} first="a year" second="a month" />
            {vietqr && (
              <Swap as="p" className="muted" style={{ justifyItems: "end" }} showFirst={yearly} first={`or ${formatVnd(prices.yearly.vnd)} by VietQR`} second={`or ${formatVnd(prices.monthly.vnd)} by VietQR`} />
            )}
          </div>
          <PlanList items={PRO_FEATURES} />
          <div className="stack" style={{ "--gap": "10px", marginTop: "auto" }}>
            <Link className="btn btn-ink btn-lg" href={signedIn ? PRO_SCREEN : SIGN_IN_THEN_PRICING} onClick={(event) => void goPro(event)}>Go Pro</Link>
            {vietqr && (
              <Link className="btn btn-line btn-lg" href={signedIn ? vietQrScreen : `/login?next=${encodeURIComponent(vietQrScreen)}`}>Pay by VietQR</Link>
            )}
            <Swap as="p" className="caption" showFirst={yearly} first={`Renews every year. Cancel any time.${prepaid}`} second={`Renews every month. Cancel any time.${prepaid}`} />
          </div>
        </article>
      </section>
    </>
  );
}
