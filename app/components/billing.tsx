"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { PLANS, formatUsd, formatVnd, yearlySavingsPercent, type BillingPlan } from "@/lib/billing/plans";
import { useLocale } from "./app-providers";

type BillingUser = {
  email: string;
  isPro: boolean;
  proUntil: number | null;
  proSource: "polar" | "sepay" | "polar+sepay" | null;
  polarCustomerId: string | null;
  polarSubscriptionActive: boolean;
};

type BillingOrder = {
  id: string;
  plan: BillingPlan;
  amount_vnd: number;
  reference: string;
  qr_url: string;
  status: "pending" | "paid";
};

export function Billing({
  initialUser,
  polarEnabled,
  portalEnabled,
  sepayEnabled,
  initialPlan,
  initialSePay,
  polarReturn,
  timezone,
}: {
  timezone: string;
  initialUser: BillingUser;
  polarEnabled: boolean;
  portalEnabled: boolean;
  sepayEnabled: boolean;
  initialPlan: BillingPlan;
  initialSePay: boolean;
  polarReturn: boolean;
}) {
  const locale = useLocale();
  const vi = locale === "vi";
  const [user, setUser] = useState(initialUser);
  const [plan, setPlan] = useState<BillingPlan>(initialPlan);
  const [order, setOrder] = useState<BillingOrder | null>(null);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [startingCheckout, setStartingCheckout] = useState(false);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [waitingForPolar, setWaitingForPolar] = useState(
    polarReturn && !(initialUser.polarSubscriptionActive || initialUser.proSource?.includes("polar")),
  );
  const [polarTimedOut, setPolarTimedOut] = useState(false);
  const initialOrderStarted = useRef(false);

  useEffect(() => {
    if (polarReturn && (initialUser.polarSubscriptionActive || initialUser.proSource?.includes("polar"))) {
      setMessage(vi ? "Thanh toán thành công — Pro đã được kích hoạt." : "Payment confirmed — Pro is now active.");
    }
  }, [initialUser.polarSubscriptionActive, initialUser.proSource, polarReturn, vi]);

  const refreshUser = useCallback(async () => {
    const response = await fetch("/api/me", { cache: "no-store" });
    if (!response.ok) return null;
    const data = await response.json() as { user: { email: string; is_pro: boolean; pro_until: number | null; polar_pro_until: number | null; pro_source: BillingUser["proSource"]; polar_customer_id: string | null; polar_subscription_id: string | null } };
    const next = {
      email: data.user.email,
      isPro: data.user.is_pro,
      proUntil: data.user.pro_until,
      proSource: data.user.pro_source,
      polarCustomerId: data.user.polar_customer_id,
      polarSubscriptionActive: Boolean(data.user.polar_subscription_id && (data.user.polar_pro_until ?? 0) > Date.now()),
    };
    setUser(next);
    return next;
  }, []);

  const createOrder = useCallback(async (selectedPlan: BillingPlan) => {
    if (!sepayEnabled || user.polarSubscriptionActive) return;
    setCreatingOrder(true);
    setError("");
    setMessage("");
    setPlan(selectedPlan);
    try {
      const response = await fetch("/api/billing/sepay/order", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan: selectedPlan }),
      });
      const data = await response.json() as BillingOrder & { error?: string };
      if (response.status === 409 && data.error === "polar_subscription_active") {
        setOrder(null);
        setMessage(vi
          ? "Bạn đã có gói thẻ đang hoạt động — hãy quản lý gói đó thay vì tạo mã VietQR."
          : "You already have an active card subscription — manage it instead of creating a VietQR order.");
        await refreshUser();
        return;
      }
      if (!response.ok) throw new Error(data.error || "order_failed");
      setOrder({ ...data, plan: selectedPlan, status: "pending" });
    } catch {
      setError(vi ? "Không thể tạo mã VietQR. Vui lòng thử lại." : "Could not create a VietQR order. Please try again.");
    } finally {
      setCreatingOrder(false);
    }
  }, [refreshUser, sepayEnabled, user.polarSubscriptionActive, vi]);

  useEffect(() => {
    if (!initialSePay || !sepayEnabled || initialUser.polarSubscriptionActive || initialOrderStarted.current) return;
    initialOrderStarted.current = true;
    void createOrder(initialPlan);
  }, [createOrder, initialPlan, initialSePay, initialUser.polarSubscriptionActive, sepayEnabled]);

  useEffect(() => {
    if (!waitingForPolar) return;
    let active = true;
    let attempts = 0;
    const poll = async () => {
      attempts++;
      const next = await refreshUser().catch(() => null);
      if (!active) return;
      if (next?.polarSubscriptionActive || next?.proSource?.includes("polar")) {
        setWaitingForPolar(false);
        setMessage(vi ? "Thanh toán thành công — Pro đã được kích hoạt." : "Payment confirmed — Pro is now active.");
        return;
      }
      if (attempts >= 24) {
        setWaitingForPolar(false);
        setPolarTimedOut(true);
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [refreshUser, vi, waitingForPolar]);

  useEffect(() => {
    if (!order || order.status !== "pending") return;
    let active = true;
    const poll = async () => {
      const response = await fetch(`/api/billing/orders/${encodeURIComponent(order.id)}`, { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json() as { status: BillingOrder["status"] };
      if (!active || data.status !== "paid") return;
      setOrder((current) => current ? { ...current, status: "paid" } : current);
      setMessage(vi ? "Đã nhận thanh toán. Gói Pro đã được gia hạn." : "Payment received. Your Pro plan has been extended.");
      await refreshUser();
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [order, refreshUser, vi]);

  async function openPortal() {
    setOpeningPortal(true);
    setError("");
    try {
      const response = await fetch("/api/billing/polar/portal", { method: "POST" });
      const data = await response.json() as { url?: string };
      if (!response.ok || !data.url) throw new Error("portal_failed");
      window.location.assign(data.url);
    } catch {
      setError(vi ? "Không thể mở cổng quản lý thanh toán." : "Could not open the billing portal.");
    } finally {
      setOpeningPortal(false);
    }
  }

  async function startPolarCheckout() {
    setStartingCheckout(true);
    setError("");
    try {
      const response = await fetch("/api/billing/polar/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await response.json() as { url?: string };
      if (response.status === 409) {
        await openPortal();
        return;
      }
      if (!response.ok || !data.url) throw new Error("checkout_failed");
      window.location.assign(data.url);
    } catch {
      setError(vi ? "Không thể mở thanh toán thẻ. Vui lòng thử lại." : "Could not start card checkout. Please try again.");
    } finally {
      setStartingCheckout(false);
    }
  }

  async function copyReference() {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError(vi ? "Không thể sao chép nội dung chuyển khoản." : "Could not copy the transfer reference.");
    }
  }

  const sourceName = user.proSource === "polar"
    ? (vi ? "Thẻ thanh toán · Polar" : "Card · Polar")
    : user.proSource === "sepay"
      ? (vi ? "VietQR · SePay" : "VietQR · SePay")
      : user.proSource === "polar+sepay"
        ? (vi ? "Polar + SePay" : "Polar + SePay")
        : (vi ? "Gói miễn phí" : "Free plan");
  const until = user.isPro && user.proUntil
    ? new Date(user.proUntil).toLocaleDateString(vi ? "vi-VN" : "en-US", { year: "numeric", month: "long", day: "numeric", timeZone: timezone })
    : null;

  return (
    <main className="content billing-page">
      <header className="billing-heading">
        <span className="eyebrow">{vi ? "TÀI KHOẢN CỦA BẠN" : "YOUR ACCOUNT"}</span>
        <h1 className="section-title">{vi ? "Gói thành viên" : "Your membership"}</h1>
        <p className="muted">{user.email}</p>
      </header>

      <section className="card billing-plan-card">
        <div>
          <span className="pricing-kicker">{vi ? "GÓI HIỆN TẠI" : "CURRENT PLAN"}</span>
          <h2 className="billing-plan-title">
            {user.isPro ? "Pro" : (vi ? "Miễn phí" : "Free")}
            <span className={`plan-badge${user.isPro ? " is-pro" : ""}`}>{user.isPro ? "Pro" : (vi ? "Miễn phí" : "Free")}</span>
          </h2>
          <p className="muted" suppressHydrationWarning>{sourceName}{until ? ` · ${vi ? "đến" : "until"} ${until}` : ""}</p>
        </div>
        {user.polarCustomerId && portalEnabled && !user.polarSubscriptionActive && <button className="button button-secondary" type="button" disabled={openingPortal} onClick={() => void openPortal()}>
          {openingPortal ? (vi ? "Đang mở…" : "Opening…") : (vi ? "Quản lý gói thẻ" : "Manage card subscription")}
        </button>}
      </section>

      {waitingForPolar && <p className="billing-notice" role="status">{vi ? "Đang xác nhận thanh toán thẻ…" : "Confirming your card payment…"}</p>}
      {polarTimedOut && <p className="billing-notice" role="status">{vi
        ? "Thanh toán đang được xử lý. Pro sẽ xuất hiện sau khi Polar gửi xác nhận; hãy tải lại trang sau ít phút."
        : "Your payment is processing. Pro will appear after Polar confirms it; please refresh in a few minutes."}</p>}
      {message && <p className="billing-success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {user.polarSubscriptionActive && <div className="billing-notice" role="status">
        {vi
          ? (sepayEnabled
            ? "Bạn đã có gói thẻ đang hoạt động — hãy quản lý gói đó thay vì tạo mã VietQR."
            : "Bạn đã có gói thẻ đang hoạt động — hãy quản lý gói đó.")
          : (sepayEnabled
            ? "You already have an active card subscription — manage it instead of creating a VietQR order."
            : "You already have an active card subscription — manage it.")}
        {user.polarCustomerId && portalEnabled && <button className="button button-secondary" type="button" disabled={openingPortal} onClick={() => void openPortal()}>
          {openingPortal ? (vi ? "Đang mở…" : "Opening…") : (vi ? "Quản lý gói thẻ" : "Manage card subscription")}
        </button>}
      </div>}

      {!user.polarSubscriptionActive && <section className="card billing-options">
        <div className="billing-section-heading">
          <div>
            <span className="pricing-kicker">{vi ? "NÂNG CẤP HOẶC GIA HẠN" : "UPGRADE OR RENEW"}</span>
            <h2>{vi ? "Chọn chu kỳ Pro" : "Choose a Pro period"}</h2>
          </div>
          <Link href="/pricing" className="button button-quiet">{vi ? "Xem chi tiết gói" : "Compare plans"}</Link>
        </div>
        <div className="billing-periods">
          {(Object.keys(PLANS) as BillingPlan[]).map((period) => (
            <button key={period} type="button" className={plan === period ? "active" : ""} aria-pressed={plan === period} onClick={() => setPlan(period)}>
              <strong>{vi ? (period === "monthly" ? "1 tháng" : "12 tháng") : (period === "monthly" ? "1 month" : "12 months")}{period === "yearly" && <em className="badge badge-brand">{vi ? `Tiết kiệm ${yearlySavingsPercent("vnd")}%` : `Save ${yearlySavingsPercent("usd")}%`}</em>}</strong>
              <span>{formatVnd(PLANS[period].vnd, locale)} · {formatUsd(PLANS[period].usd)}</span>
            </button>
          ))}
        </div>
        <div className="billing-provider-actions">
          {polarEnabled && <button className="button button-primary" type="button" disabled={startingCheckout} onClick={() => void startPolarCheckout()}>
            {startingCheckout ? (vi ? "Đang chuyển…" : "Opening…") : (vi ? `Thanh toán thẻ · ${formatUsd(PLANS[plan].usd)}` : `Pay by card · ${formatUsd(PLANS[plan].usd)}`)}
          </button>}
          {sepayEnabled && !user.polarSubscriptionActive && <button className="button button-secondary" type="button" disabled={creatingOrder} onClick={() => void createOrder(plan)}>
            {creatingOrder ? (vi ? "Đang tạo mã…" : "Preparing QR…") : (vi ? `Tạo QR VietQR · ${formatVnd(PLANS[plan].vnd, locale)}` : `Create VietQR · ${formatVnd(PLANS[plan].vnd, locale)}`)}
          </button>}
          {!polarEnabled && !sepayEnabled && <p className="coming-soon">{vi ? "Thanh toán Pro sắp ra mắt." : "Pro payments are coming soon."}</p>}
        </div>
      </section>}

      {order && !user.polarSubscriptionActive && <section className="card sepay-order-card">
        <div>
          <span className="pricing-kicker">{vi ? "THANH TOÁN VIETQR" : "VIETQR PAYMENT"}</span>
          <h2>{order.status === "paid" ? (vi ? "Đã thanh toán" : "Paid") : (vi ? "Quét mã để thanh toán" : "Scan to pay")}</h2>
          <p className="muted">{vi ? "Thời hạn trả trước sẽ được cộng dồn vào gói hiện tại." : "Prepaid time stacks on top of your current plan."}</p>
          {order.status === "pending" ? <img className="sepay-qr" src={order.qr_url} alt={vi ? "Mã VietQR thanh toán Speak 30 Days" : "Speak 30 Days VietQR payment code"} /> : <p className="billing-success">{vi ? "Gói Pro đã được kích hoạt." : "Pro has been activated."}</p>}
          <p className="sepay-amount">{formatVnd(order.amount_vnd, locale)}</p>
          <div className="transfer-reference">
            <div><span>{vi ? "Nội dung chuyển khoản" : "Transfer reference"}</span><strong>{order.reference}</strong></div>
            <button type="button" className="button button-secondary" onClick={() => void copyReference()}>{copied ? (vi ? "Đã sao chép" : "Copied") : (vi ? "Sao chép" : "Copy")}</button>
          </div>
          {order.status === "pending" && <p className="muted">{vi ? "Trang tự kiểm tra trạng thái mỗi 5 giây." : "Payment status is checked every 5 seconds."}</p>}
        </div>
      </section>}
    </main>
  );
}
