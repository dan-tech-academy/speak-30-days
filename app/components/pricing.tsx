"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PLANS, type BillingPlan } from "@/lib/billing/plans";
import { useLocale } from "@/lib/i18n";

function formatVnd(amount: number, locale: "vi" | "en") {
  return `${amount.toLocaleString(locale === "vi" ? "vi-VN" : "en-US")}₫`;
}

export function Pricing({ polarEnabled, sepayEnabled, mediaAvailable }: {
  polarEnabled: boolean;
  sepayEnabled: boolean;
  mediaAvailable: boolean;
}) {
  const locale = useLocale();
  const vi = locale === "vi";
  const router = useRouter();
  const [plan, setPlan] = useState<BillingPlan>("monthly");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selection = PLANS[plan];
  const savings = Math.round((1 - PLANS.yearly.usd / (PLANS.monthly.usd * 12)) * 100);

  async function startPolarCheckout() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/billing/polar/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await response.json() as { url?: string; error?: string };
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent("/pricing")}`);
        return;
      }
      if (response.status === 409) {
        router.push("/billing");
        return;
      }
      if (!response.ok || !data.url) throw new Error(data.error || "checkout_failed");
      window.location.assign(data.url);
    } catch {
      setError(vi ? "Không thể mở thanh toán thẻ. Vui lòng thử lại." : "Could not start card checkout. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="content pricing-page">
      <header className="pricing-heading">
        <span className="eyebrow">{vi ? "ĐẦU TƯ CHO GIỌNG NÓI CỦA BẠN" : "INVEST IN YOUR VOICE"}</span>
        <h1 className="section-title">{vi ? "Luyện tập mỗi ngày. Tiến bộ lâu dài." : "Practice daily. Grow with confidence."}</h1>
        <p className="muted">{vi
          ? "Bắt đầu miễn phí, nâng cấp khi bạn muốn nhận coaching không giới hạn và làm sạch bản ghi."
          : "Start free, then upgrade for unlimited coaching and recording clean-up."}</p>
      </header>

      <div className="billing-toggle" role="tablist" aria-label={vi ? "Chu kỳ thanh toán" : "Billing period"}>
        <button type="button" role="tab" aria-selected={plan === "monthly"} className={plan === "monthly" ? "active" : ""} onClick={() => setPlan("monthly")}>
          {vi ? "Hàng tháng" : "Monthly"}
        </button>
        <button type="button" role="tab" aria-selected={plan === "yearly"} className={plan === "yearly" ? "active" : ""} onClick={() => setPlan("yearly")}>
          {vi ? "Hàng năm" : "Yearly"} <span>{vi ? `Tiết kiệm ${Math.round((1 - PLANS.yearly.vnd / (PLANS.monthly.vnd * 12)) * 100)}%` : `Save ${savings}%`}</span>
        </button>
      </div>

      <div className="pricing-grid">
        <section className="card pricing-card">
          <div className="pricing-card-heading">
            <span className="pricing-kicker">{vi ? "BẮT ĐẦU" : "GET STARTED"}</span>
            <h2>{vi ? "Miễn phí" : "Free"}</h2>
            <p>{vi ? "Xây dựng thói quen luyện nói 30 ngày." : "Build your 30-day speaking habit."}</p>
          </div>
          <div className="pricing-amount"><strong>$0</strong><span>{vi ? "mãi mãi" : "forever"}</span></div>
          <ul>
            <li>{vi ? "Lộ trình luyện nói 30 ngày" : "30-day speaking plan"}</li>
            <li>{vi ? "1 GiB dung lượng lưu trữ" : "1 GiB storage"}</li>
            <li>{vi ? "3 lượt coaching Claude mỗi 7 ngày" : "3 Claude coaching sessions per rolling 7 days"}</li>
            <li>{vi ? "Không bao gồm làm sạch media" : "Media clean-up not included"}</li>
          </ul>
          <Link className="button button-secondary pricing-main-cta" href="/dashboard">{vi ? "Bắt đầu miễn phí" : "Start free"}</Link>
        </section>

        <section className="card pricing-card pricing-pro-card">
          <div className="pricing-card-heading">
            <span className="pricing-kicker">{vi ? "LUYỆN TẬP KHÔNG GIỚI HẠN" : "UNLIMITED PRACTICE"}</span>
            <h2>Pro</h2>
            <p>{vi ? "Coaching sâu hơn, thêm không gian cho tiến bộ." : "More coaching, more room to grow."}</p>
          </div>
          <div className="pricing-amount">
            <strong>${selection.usd}</strong>
            <span>{plan === "monthly" ? (vi ? "/ tháng" : "/ month") : (vi ? "/ năm" : "/ year")}</span>
          </div>
          <div className="pricing-vnd">{formatVnd(selection.vnd, locale)} {vi ? (plan === "monthly" ? "/ tháng" : "/ năm") : `(${plan === "monthly" ? "monthly" : "yearly"})`}</div>
          <ul>
            <li>{vi ? "Coaching Claude không giới hạn" : "Unlimited Claude coaching"}</li>
            <li>{vi ? "50 GiB dung lượng lưu trữ" : "50 GiB storage"}</li>
            <li>{mediaAvailable
              ? (vi ? "Làm sạch bản ghi âm/video" : "Audio/video recording clean-up")
              : (vi ? "Làm sạch bản ghi âm/video — sắp ra mắt" : "Audio/video recording clean-up — coming soon")}</li>
            <li>{vi ? "AI Pro Video — sắp ra mắt" : "AI Pro Video — coming soon"}</li>
          </ul>
          {polarEnabled || sepayEnabled ? <div className="pricing-actions">
            {polarEnabled && <button className="button button-primary" type="button" disabled={busy} onClick={() => void startPolarCheckout()}>
              {busy ? (vi ? "Đang chuyển…" : "Opening…") : (vi ? `Thanh toán thẻ · $${selection.usd}` : `Pay by card · $${selection.usd}`)}
            </button>}
            {sepayEnabled && <Link className="button button-secondary" href={`/billing?pay=sepay&plan=${plan}`}>
              VietQR · {formatVnd(selection.vnd, locale)}
            </Link>}
          </div> : <p className="coming-soon" role="status">{vi ? "Thanh toán Pro sắp ra mắt." : "Pro payments are coming soon."}</p>}
          {error && <p className="clean-error" role="alert">{error}</p>}
          <p className="pricing-renewal">{vi
            ? "Thẻ thanh toán gia hạn định kỳ. VietQR là gói trả trước và thời hạn được cộng dồn."
            : "Card payments renew automatically. VietQR is prepaid and plan periods stack."}</p>
        </section>
      </div>
      <p className="pricing-footnote">{vi
        ? "Chỉ viết script để ước lượng người dùng nói trong 90s, còn người dùng khi nào nói xong, họ dừng video thì mới dừng record."
        : "The script only estimates about 90 seconds of speech. Recording stops when you finish speaking and stop the video."}</p>
    </main>
  );
}
