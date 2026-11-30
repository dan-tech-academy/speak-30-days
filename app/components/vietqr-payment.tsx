"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { BillingPlan } from "@/lib/billing/plans";
import { CopyIcon } from "./ui/icons";
import { signInAndReturn } from "./pro-billing";

// The old billing page checked a pending order this often.
const ORDER_POLL_MS = 5_000;

/** A pending VietQR order, as POST /api/billing/sepay/order returns it. */
type VietQrOrder = { id: string; reference: string; qr_url: string };

function asOrder(data: unknown): VietQrOrder | null {
  if (data === null || typeof data !== "object") return null;
  const { id, reference, qr_url: qrUrl } = data as Record<string, unknown>;
  if (typeof id !== "string" || typeof reference !== "string" || typeof qrUrl !== "string") return null;
  return qrUrl.startsWith("https://") ? { id, reference, qr_url: qrUrl } : null;
}

/** The order both sizes of the screen show; null until it arrives. */
const OrderContext = createContext<VietQrOrder | null>(null);

/**
 * The live part of the VietQR screen, once for both sizes: it creates the order (or gets the pending one
 * back), gives its code and transfer note to `VietQrCode` and `VietQrNote`, and checks the order every 5
 * seconds. Once it is paid, Me shows the new end date. The design draws no paid or failed state, so
 * neither has its own view. It adds no element.
 */
export function VietQrPayment({ plan, children }: { plan: BillingPlan; children: ReactNode }) {
  const router = useRouter();
  const [order, setOrder] = useState<VietQrOrder | null>(null);
  const started = useRef(false);
  // Set while the screen is shown, so an answer that comes after the person left does not move them.
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const create = async () => {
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
        if (response.status === 401) {
          await response.body?.cancel();
          signInAndReturn(`/pro/vietqr?plan=${plan}`);
          return;
        }
        // VietQR is not offered here (403), or a card subscription is in force (409): back to Pro.
        if (response.status === 403 || response.status === 409) {
          await response.body?.cancel();
          router.replace("/pro");
          return;
        }
        const created = asOrder(await response.json().catch(() => null));
        if (!response.ok || !created) throw new Error(`The order route answered ${response.status}`);
        setOrder(created);
      } catch (error) {
        console.error("Could not create the VietQR order", error);
      }
    };
    void create();
  }, [plan, router]);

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
          // A full load: the app bar's Pro chip comes from the root layout, which a client-side
          // navigation keeps as it was before the payment.
          window.location.replace("/me");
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

  return <OrderContext.Provider value={order}>{children}</OrderContext.Provider>;
}

/** The code tile: 256px on the phone and 320px on a large screen, by the screens' own rules. */
export function VietQrCode() {
  const order = useContext(OrderContext);
  return (
    <div className="vq-code" role="img" aria-label="VietQR code">
      {order && (
        // The code is drawn by img.vietqr.io; the tile around it carries its name. The image is as
        // wide as the square tile and fits inside it whatever its own proportions are.
        <img src={order.qr_url} alt="" style={{ width: "100%", aspectRatio: "1", objectFit: "contain", borderRadius: "inherit" }} />
      )}
    </div>
  );
}

/** The transfer note and Copy, in the phone's card or the large screen's slightly larger one. */
export function VietQrNote({ size }: { size: "phone" | "desk" }) {
  const order = useContext(OrderContext);
  const desk = size === "desk";

  async function copyNote() {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.reference);
    } catch (error) {
      console.error("Could not copy the transfer note", error);
    }
  }

  return (
    <section className="card row between" style={{ padding: desk ? "18px 18px 18px 22px" : "16px 16px 16px 20px" }} aria-label="Transfer note">
      <div className="stack" style={{ "--gap": "4px" }}>
        {/* A no-break space holds the line until the order arrives. */}
        <p className="timecode" style={{ fontSize: desk ? "22px" : "20px", fontWeight: "700", letterSpacing: ".01em" }}>{order?.reference ?? " "}</p>
        <p className="caption">Transfer note</p>
      </div>
      <button className="btn btn-line btn-sm" type="button" onClick={() => void copyNote()}>
        <CopyIcon className="is-s" />
        Copy
      </button>
    </section>
  );
}
