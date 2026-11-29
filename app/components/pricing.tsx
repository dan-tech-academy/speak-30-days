"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PLANS, formatUsd, formatVnd, yearlySavingsPercent, type BillingPlan } from "@/lib/billing/plans";
import { useLocale, useSession, useT } from "./app-providers";
import { CheckIcon, ShieldIcon, SparkleIcon } from "./icons";

export function PricingFaq() {
  const t = useT();
  const items: Array<[string, string, string, string]> = [
    [
      "Gói miễn phí gồm những gì?",
      "Bạn nhận đủ lộ trình 30 ngày với kịch bản viết riêng mỗi ngày, teleprompter theo giọng nói, ghi video hoặc âm thanh, 1 GB lưu trữ và nhận xét AI đầy đủ cho bản ghi đầu tiên.",
      "What's in the free plan?",
      "The full 30-day plan with a personal script every day, the voice-following teleprompter, video or audio recording, 1 GB of storage and complete AI feedback on your first take.",
    ],
    [
      "Pro thêm gì so với miễn phí?",
      "AI nghe mọi lần ghi: đo tốc độ, từ đệm, ngắt quãng, mức bám kịch bản và viết 3 gợi ý kèm bài tập. Nhờ vậy biểu đồ tiến bộ và so sánh Ngày 1 với Ngày 30 có dữ liệu đầy đủ. Pro cũng có 50 GB lưu trữ.",
      "What does Pro add?",
      "AI reviews every take: pace, filler words, pauses and script coverage, plus three improvements with drills. That fills your progress charts and the day 1 vs day 30 comparison. Pro also includes 50 GB of storage.",
    ],
    [
      "Tôi thanh toán bằng cách nào?",
      "Thẻ quốc tế qua Polar (tính bằng USD, tự gia hạn, hủy bất cứ lúc nào trong cổng quản lý) hoặc chuyển khoản VietQR bằng app ngân hàng (tính bằng VND, trả trước, không tự gia hạn).",
      "How do I pay?",
      "By card through Polar (USD, renews automatically, cancel any time in the billing portal) or by VietQR bank transfer (VND, prepaid, never renews automatically).",
    ],
    [
      "Thanh toán VietQR nhiều lần thì sao?",
      "Mỗi lần thanh toán cộng thêm thời hạn vào sau ngày hết hạn hiện tại, nên bạn không mất ngày Pro nào.",
      "What if I pay by VietQR more than once?",
      "Each payment adds its period after your current end date, so you never lose Pro days.",
    ],
    [
      "Hết Pro thì bản ghi của tôi ra sao?",
      "Bản ghi vẫn được giữ nguyên. Dung lượng quay về 1 GB; nếu đang dùng nhiều hơn, bạn xóa bớt hoặc gia hạn để tải bản ghi mới.",
      "What happens to my recordings when Pro ends?",
      "Your recordings stay. Storage returns to 1 GB; if you're over it, delete some takes or renew before uploading new ones.",
    ],
    [
      "Bản ghi có riêng tư không?",
      "Có. Bản ghi chỉ phát qua tài khoản của bạn, không có đường dẫn công khai. Âm thanh được chép lời bằng Cloudflare Workers AI và nhận xét bằng Anthropic Claude để tạo phản hồi cho bạn.",
      "Are my recordings private?",
      "Yes. Takes only play through your signed-in account and never get public links. Audio is transcribed with Cloudflare Workers AI and reviewed by Anthropic Claude to create your feedback.",
    ],
  ];
  return (
    <section className="faq" aria-labelledby="faq-title">
      <h2 id="faq-title">{t("Câu hỏi thường gặp", "Frequently asked questions")}</h2>
      {items.map(([viQ, viA, enQ, enA]) => (
        <details key={enQ}>
          <summary>{t(viQ, enQ)}</summary>
          <p>{t(viA, enA)}</p>
        </details>
      ))}
    </section>
  );
}

export function Pricing({ polarEnabled, sepayEnabled, mediaAvailable }: {
  polarEnabled: boolean;
  sepayEnabled: boolean;
  mediaAvailable: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const session = useSession();
  const router = useRouter();
  const [plan, setPlan] = useState<BillingPlan>("yearly");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selection = PLANS[plan];
  const primaryPrice = locale === "vi" ? formatVnd(selection.vnd, locale) : formatUsd(selection.usd);
  const secondaryPrice = locale === "vi" ? formatUsd(selection.usd) : formatVnd(selection.vnd, locale);
  const perMonth = plan === "yearly"
    ? (locale === "vi" ? formatVnd(Math.round(selection.vnd / 12 / 1000) * 1000, locale) : formatUsd(Math.round(selection.usd / 12 * 100) / 100))
    : null;

  async function startPolarCheckout() {
    if (!session.signedIn) { router.push(`/login?next=${encodeURIComponent("/pricing")}`); return; }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/billing/polar/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await response.json().catch(() => ({})) as { url?: string; error?: string };
      if (response.status === 401) { router.push(`/login?next=${encodeURIComponent("/pricing")}`); return; }
      if (response.status === 409) { router.push("/billing"); return; }
      if (!response.ok || !data.url) throw new Error(data.error || "checkout_failed");
      window.location.assign(data.url);
    } catch {
      setError(t("Không mở được trang thanh toán thẻ. Vui lòng thử lại.", "Couldn't open card checkout. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="content pricing-page">
      <header className="pricing-head">
        <span className="eyebrow">{t("Bảng giá", "Pricing")}</span>
        <h1 className="section-title">{t("Bắt đầu miễn phí. Nâng cấp khi muốn AI kèm bạn mỗi ngày.", "Start free. Upgrade when you want AI coaching every day.")}</h1>
        <p className="muted">{t("Gói miễn phí đủ để đi hết 30 ngày. Pro cho bạn nhận xét AI sau mọi lần ghi để thấy rõ mình tiến bộ thế nào.", "The free plan covers all 30 days. Pro adds AI feedback after every take so you can see exactly how you improve.")}</p>
      </header>

      <div className="segmented period-switch" role="group" aria-label={t("Chu kỳ thanh toán", "Billing period")}>
        <button type="button" aria-pressed={plan === "monthly"} onClick={() => setPlan("monthly")}>{t("Theo tháng", "Monthly")}</button>
        <button type="button" aria-pressed={plan === "yearly"} onClick={() => setPlan("yearly")}>
          {t("Theo năm", "Yearly")}<span className="badge badge-brand">{t(`Tiết kiệm ${yearlySavingsPercent(locale === "vi" ? "vnd" : "usd")}%`, `Save ${yearlySavingsPercent("usd")}%`)}</span>
        </button>
      </div>

      <div className="pricing-grid">
        <section className="card pricing-card" aria-labelledby="free-title">
          <span className="pricing-kicker">{t("Miễn phí", "Free")}</span>
          <h2 id="free-title">{t("Bắt đầu thói quen", "Build the habit")}</h2>
          <div className="pricing-amount"><strong>{locale === "vi" ? "0₫" : "$0"}</strong><span>{t("mãi mãi", "forever")}</span></div>
          <ul className="pricing-features">
            <li><CheckIcon size={17} />{t("Lộ trình 30 ngày, kịch bản viết riêng mỗi ngày", "30-day plan with a personal script every day")}</li>
            <li><CheckIcon size={17} />{t("Teleprompter theo giọng nói, ghi video hoặc âm thanh", "Voice-following teleprompter, video or audio")}</li>
            <li><CheckIcon size={17} />{t("Nhận xét AI cho bản ghi đầu tiên", "AI feedback on your first take")}</li>
            <li><CheckIcon size={17} />{t("Nhắc luyện tập qua email, chuỗi ngày liên tiếp", "Email reminders and streaks")}</li>
            <li><CheckIcon size={17} />{t("1 GB lưu trữ", "1 GB storage")}</li>
          </ul>
          <Link className="button button-secondary button-block pricing-cta" href={session.signedIn ? "/dashboard" : "/login"}>
            {session.signedIn ? t("Về lộ trình", "Go to my plan") : t("Bắt đầu miễn phí", "Start free")}
          </Link>
        </section>

        <section className="card pricing-card is-pro" aria-labelledby="pro-title">
          <span className="pricing-kicker"><SparkleIcon size={14} />Pro</span>
          <h2 id="pro-title">{t("AI kèm bạn sau mọi lần ghi", "AI coaching after every take")}</h2>
          <div className="pricing-amount">
            <strong>{primaryPrice}</strong>
            <span>{plan === "monthly" ? t("/ tháng", "/ month") : t("/ năm", "/ year")}</span>
          </div>
          <p className="pricing-alt">{perMonth ? t(`≈ ${perMonth}/tháng · `, `≈ ${perMonth}/month · `) : ""}{t(`hoặc ${secondaryPrice}`, `or ${secondaryPrice}`)}</p>
          <ul className="pricing-features">
            <li><CheckIcon size={17} />{t("Nhận xét AI cho mọi bản ghi: tốc độ, từ đệm, ngắt quãng, bám kịch bản", "AI feedback on every take: pace, fillers, pauses, script coverage")}</li>
            <li><CheckIcon size={17} />{t("3 gợi ý cải thiện kèm bài tập sau mỗi lần ghi", "Three improvements with drills after each take")}</li>
            <li><CheckIcon size={17} />{t("Biểu đồ tiến bộ và so sánh Ngày 1 với Ngày 30", "Progress charts and day 1 vs day 30 comparison")}</li>
            <li><CheckIcon size={17} />{t("50 GB lưu trữ", "50 GB storage")}</li>
            {mediaAvailable && <li><CheckIcon size={17} />{t("Làm sạch bản ghi: cắt khoảng lặng, từ đệm, khử nhiễu", "Clean-up: cut silences and fillers, reduce noise")}</li>}
          </ul>
          {polarEnabled || sepayEnabled ? (
            <div className="pricing-actions">
              {polarEnabled && (
                <button className="button button-primary button-block" type="button" disabled={busy} onClick={() => void startPolarCheckout()}>
                  {busy ? <span className="spinner" /> : null}{t(`Thanh toán thẻ · ${formatUsd(selection.usd)}`, `Pay by card · ${formatUsd(selection.usd)}`)}
                </button>
              )}
              {sepayEnabled && (
                <Link className={`button button-block ${polarEnabled ? "button-secondary" : "button-primary"}`} href={session.signedIn ? `/billing?pay=sepay&plan=${plan}` : `/login?next=${encodeURIComponent(`/billing?pay=sepay&plan=${plan}`)}`}>
                  {t(`Chuyển khoản VietQR · ${formatVnd(selection.vnd, locale)}`, `VietQR transfer · ${formatVnd(selection.vnd, locale)}`)}
                </Link>
              )}
            </div>
          ) : <p className="notice" role="status">{t("Thanh toán Pro sẽ sớm mở.", "Pro payments open soon.")}</p>}
          {error && <p className="error" role="alert">{error}</p>}
          <p className="pricing-note"><ShieldIcon size={15} />{t("Thẻ: tự gia hạn, hủy bất cứ lúc nào. VietQR: trả trước, không tự gia hạn, thời hạn được cộng dồn.", "Card: renews automatically, cancel any time. VietQR: prepaid, never auto-renews, periods stack.")}</p>
          {!mediaAvailable && (
            <div className="pricing-soon">
              <span>{t("Sắp ra mắt cho Pro", "Coming soon to Pro")}</span>
              <p>{t("Làm sạch bản ghi (cắt khoảng lặng, từ đệm) · AI Pro Video", "Recording clean-up (silences, fillers) · AI Pro Video")}</p>
            </div>
          )}
        </section>
      </div>

      <PricingFaq />
    </main>
  );
}
