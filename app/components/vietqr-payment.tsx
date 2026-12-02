"use client";

import { useRouter } from "next/navigation";
import { createContext, Fragment, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { BillingPlan } from "@/lib/billing/plans";
import { ErrorLine } from "./ui/error-line";
import { CheckIcon, CopyIcon } from "./ui/icons";
import { Celebrate } from "./celebrate";
import { signInAndReturn } from "./pro-billing";
import { asOrder, orderExit, type VietQrOrder } from "./vietqr-order";

// The old billing page checked a pending order this often.
const ORDER_POLL_MS = 5_000;
// How long "Paid" shows, with its burst of confetti, before Me opens.
const PAID_MS = 2200;
// How long Copy says "Copied" once the note is on the clipboard.
const COPIED_MS = 1_600;

// VietQRError's line above "Try again"; the no-break spaces keep "try again" on one line.
const NOT_CREATED = "We couldn’t create the code. Check your connection, then try again.";

// The code is as wide as the square tile and fits inside it whatever its own proportions are.
const CODE_IMAGE = { width: "100%", aspectRatio: "1", objectFit: "contain", borderRadius: "inherit" } as const;
// An image still loading takes no room, so the placeholder keeps the whole tile until it is ready.
const CODE_IMAGE_LOADING = { ...CODE_IMAGE, display: "none" } as const;
const CODE_PLACEHOLDER = { width: "100%", height: "100%", borderRadius: "inherit" } as const;
// A short line as tall as the note's own line (its line height is one em), so nothing moves when the note arrives.
const NOTE_PLACEHOLDER = { width: "8em", margin: "calc((1em - 14px) / 2) 0" } as const;
const PHONE_STATUS = { "--gap": "12px" } as const;
const DESK_STATUS = { "--gap": "12px", paddingLeft: "4px" } as const;
// The kit draws its checks in the accent's text tone.
const PAID_CHECK = { color: "var(--accent-text)" } as const;

type VietQrState = {
  /** The order both sizes show; null until it arrives. */
  order: VietQrOrder | null;
  /**
   * How many times creating the order failed; with no order, any failure shows VietQRError. The line
   * is keyed by it, so a failed retry draws it afresh and a screen reader announces it again.
   */
  failures: number;
  /** An order is being asked for, so "Try again" shows that it is working. */
  busy: boolean;
  /** The order is paid: the status says so for a moment before Me opens. */
  paid: boolean;
  /** "Try again": asks for the order again, unless a request is already out. */
  retry: () => void;
};

const VietQrContext = createContext<VietQrState | null>(null);

function useVietQr(): VietQrState {
  const value = useContext(VietQrContext);
  if (!value) throw new Error("The VietQR code, note, status and details must be used within VietQrPayment");
  return value;
}

/**
 * The live part of the VietQR screen, once for both sizes: it creates the order (or gets the pending one
 * back), gives its code and transfer note to `VietQrCode` and `VietQrNote`, and checks the order every 5
 * seconds. Once it is paid, `VietQrStatus` says so for a moment, then Me shows the new end date. When the
 * order cannot be created, both sizes show VietQRError, whose "Try again" asks for it again, one request
 * at a time. It adds no element.
 */
export function VietQrPayment({ plan, children }: { plan: BillingPlan; children: ReactNode }) {
  const router = useRouter();
  const [order, setOrder] = useState<VietQrOrder | null>(null);
  const [failures, setFailures] = useState(0);
  // Set while an order request is out, and kept while the window leaves for sign-in or Pro.
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState(false);
  const started = useRef(false);
  const creating = useRef(false);
  // Set while the screen is shown, so an answer that comes after the person left does not move them.
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const create = useCallback(async () => {
    if (creating.current) return;
    creating.current = true;
    setBusy(true);
    let leaving = false;
    try {
      const response = await fetch("/api/billing/sepay/order", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      if (!mounted.current) {
        await response.body?.cancel();
        return;
      }
      const exit = orderExit(response.status);
      if (exit) {
        await response.body?.cancel();
        if (!mounted.current) return;
        leaving = true;
        if (exit === "sign_in") signInAndReturn(`/pro/vietqr?plan=${plan}`);
        else router.replace("/pro");
        return;
      }
      const created = asOrder(await response.json().catch(() => null));
      if (!response.ok || !created) throw new Error(`The order route answered ${response.status}`);
      setOrder(created);
    } catch (error) {
      console.error("Could not create the VietQR order", error);
      if (mounted.current) setFailures((count) => count + 1);
    } finally {
      creating.current = false;
      if (!leaving) setBusy(false);
    }
  }, [plan, router]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void create();
  }, [create]);

  useEffect(() => {
    if (!order) return;
    let active = true;
    let timer: number | undefined;
    const check = async () => {
      try {
        const response = await fetch(`/api/billing/orders/${encodeURIComponent(order.id)}`, { cache: "no-store" });
        if (!response.ok) {
          // An unread body keeps the connection open between checks
          await response.body?.cancel();
          throw new Error(`The order status route answered ${response.status}`);
        }
        const data = (await response.json()) as { status?: unknown };
        if (active && data.status === "paid") {
          // "Paid" shows for a moment first. Then a full load: the app bar's Pro chip comes from the
          // root layout, which a client-side navigation keeps as it was before the payment.
          setPaid(true);
          timer = window.setTimeout(() => window.location.replace("/me"), PAID_MS);
          return;
        }
      } catch (error) {
        console.error("Could not check the VietQR order", error);
      }
      if (active) timer = window.setTimeout(() => void check(), ORDER_POLL_MS);
    };
    void check();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [order]);

  return (
    <VietQrContext.Provider value={{ order, failures, busy, paid, retry: () => void create() }}>
      {children}
    </VietQrContext.Provider>
  );
}

/**
 * The code tile: 256px on the phone and 320px on a large screen, by the screens' own rules. A soft
 * placeholder fills it until the code's image has loaded, which then rises in. Without an order after a
 * failure, it holds VietQRError's crossed-out code.
 */
export function VietQrCode() {
  const { order, failures, paid } = useVietQr();
  // The code's image has loaded, or could not load; either way the placeholder has done its part.
  const [drawn, setDrawn] = useState(false);
  const failed = !order && failures > 0;
  return (
    // While the transfer is awaited, the tile glows softly around the code; the code itself stays still,
    // so a banking app scans it as well as ever. Once paid, the tile springs in a green glow.
    <div className={paid ? "vq-code is-paid" : order && drawn ? "vq-code is-waiting" : "vq-code"} role="img" aria-label={failed ? "No VietQR code" : "VietQR code"}>
      {order && (
        // The code is drawn by img.vietqr.io; the tile around it carries its name.
        <img
          src={order.qr_url}
          alt=""
          className={drawn ? "m-qr" : undefined}
          style={drawn ? CODE_IMAGE : CODE_IMAGE_LOADING}
          onLoad={() => setDrawn(true)}
          onError={() => setDrawn(true)}
        />
      )}
      {!failed && !drawn && <span className="m-skel" aria-hidden="true" style={CODE_PLACEHOLDER}></span>}
      {failed && (
        <svg className="ic vq-none" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1.5"></rect><rect x="14" y="4" width="6" height="6" rx="1.5"></rect><rect x="4" y="14" width="6" height="6" rx="1.5"></rect><path d="M14 14h2M14 17.5v2.5M17.5 17.5H20M20 14v.01"></path><path d="M3.5 3.5l17 17"></path></svg>
      )}
    </div>
  );
}

/**
 * What follows the code and the amount: `children` (the transfer note, the waiting status and the
 * steps) while the order is on its way or shown, or VietQRError's line and blue "Try again" in their
 * place when it could not be created.
 */
export function VietQrDetails({ children }: { children: ReactNode }) {
  const { order, failures, busy, retry } = useVietQr();
  if (order || failures === 0) return <>{children}</>;
  return (
    <div className="stack" style={{ "--gap": "14px" }}>
      <ErrorLine key={failures}>{NOT_CREATED}</ErrorLine>
      <button className="btn btn-air btn-lg btn-block" type="button" aria-busy={busy || undefined} onClick={retry}>Try again</button>
    </div>
  );
}

/**
 * The transfer note and Copy, in the phone's card or the large screen's slightly larger one. A short
 * placeholder holds the note's line until the order arrives, and Copy says "Copied" with a check for a
 * moment once the note is on the clipboard.
 */
export function VietQrNote({ size }: { size: "phone" | "desk" }) {
  const { order } = useVietQr();
  const [copied, setCopied] = useState(false);
  const desk = size === "desk";

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copyNote() {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.reference);
      setCopied(true);
    } catch (error) {
      console.error("Could not copy the transfer note", error);
    }
  }

  return (
    <section className="card row between" style={{ padding: desk ? "18px 18px 18px 22px" : "16px 16px 16px 20px" }} aria-label="Transfer note">
      <div className="stack" style={{ "--gap": "4px" }}>
        <p className="timecode" style={{ fontSize: desk ? "22px" : "20px", fontWeight: "700", letterSpacing: ".01em" }}>
          {order ? order.reference : <span className="m-skel" aria-hidden="true" style={NOTE_PLACEHOLDER}></span>}
        </p>
        <p className="caption">Transfer note</p>
      </div>
      <button className="btn btn-line btn-sm" type="button" onClick={() => void copyNote()}>
        {copied ? <CheckIcon className="is-s" /> : <CopyIcon className="is-s" />}
        <span key={copied ? "copied" : "copy"} className="m-roll">{copied ? "Copied" : "Copy"}</span>
      </button>
    </section>
  );
}

/**
 * The status under the note: the breathing dot and "Waiting for payment", then, once the order is paid,
 * "Paid" with a check rising into its place until Me opens. The row stays put, so a screen reader hears
 * the change. The large screen's row is set in by 4px.
 */
export function VietQrStatus({ size }: { size: "phone" | "desk" }) {
  const { paid } = useVietQr();
  return (
    <div className="row" style={size === "desk" ? DESK_STATUS : PHONE_STATUS} role="status">
      {paid ? (
        <Fragment key="paid">
          <CheckIcon className="m-in m-check" style={PAID_CHECK} />
          <p className="strong m-in">Paid</p>
          <Celebrate />
        </Fragment>
      ) : (
        <Fragment key="waiting">
          <span className="vq-dot"></span>
          <p className="strong m-glow">Waiting for payment</p>
        </Fragment>
      )}
    </div>
  );
}
