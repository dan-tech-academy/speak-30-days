"use client";

import Link from "next/link";
import { PLANS, formatUsd, formatVnd } from "@/lib/billing/plans";
import { useLocale, useSession, useT } from "./app-providers";
import {
  ArrowRightIcon, CameraIcon, ChartIcon, CheckIcon, ClockIcon, MicrophoneIcon, ScrollTextIcon, ShieldIcon, SparkleIcon, TargetIcon, UserIcon, WaveIcon,
} from "./icons";

// The four weeks of a 30-day journey as this page describes them; journeys name their own weeks.
const JOURNEY_STAGES = [
  { week: 1, title: "Introduce yourself", hint: "Who you are, what you do and why." },
  { week: 2, title: "Storytelling", hint: "Situation, conflict, turning point, lesson." },
  { week: 3, title: "Your point of view", hint: "Take a position and defend it." },
  { week: 4, title: "Persuade & reflect", hint: "Call to action; day 30 looks back." },
];

function HeroPreview() {
  const t = useT();
  return (
    <div className="hero-preview" role="img" aria-label={t("Minh hoạ: teleprompter và nhận xét AI sau một lần ghi", "Illustration: the teleprompter and AI feedback after a take")}>
      <div className="preview-stage">
        <div className="preview-topline"><span className="rec-dot" />REC · 0:47</div>
        <p className="preview-script">
          <span className="is-spoken">{t("Xin chào, tôi là Minh. Ba năm trước, ", "Hi, I'm Alex. Three years ago, ")}</span>
          <span className="is-current">{t("tôi run đến mức ", "I was so nervous ")}</span>
          {t("không dám bật camera trong cuộc họp đầu tiên…", "I couldn't turn my camera on in my first meeting…")}
        </p>
        <div className="preview-wave" aria-hidden="true">{Array.from({ length: 28 }, (_, index) => <span key={index} style={{ height: `${18 + ((index * 37) % 60)}%` }} />)}</div>
      </div>
      <div className="preview-feedback">
        <span className="preview-feedback-title"><SparkleIcon size={15} />{t("Nhận xét AI", "AI feedback")}</span>
        <div className="preview-metrics">
          <span><b>{t("168", "148")}</b> {t("tiếng/phút", "wpm")}<em>{t("Đúng nhịp", "On pace")}</em></span>
          <span><b>2</b> {t("từ đệm", "fillers")}</span>
          <span><b>96%</b> {t("bám kịch bản", "coverage")}</span>
        </div>
        <p>{t("Mở đầu tự tin. Lần tới: dừng nửa nhịp trước câu chốt.", "Confident opening. Next time: pause half a beat before your key line.")}</p>
      </div>
    </div>
  );
}

function LandingFaq() {
  const t = useT();
  const items: Array<[string, string, string, string]> = [
    ["Tôi có cần nói giỏi sẵn không?", "Không. Mỗi ngày bạn đọc nguyên văn một kịch bản 90 giây viết riêng cho bạn — không cần học thuộc hay ứng biến. Kỹ năng tăng dần theo 4 chặng.", "Do I need to be a good speaker already?", "No. Each day you read a 90-second script written for you, verbatim — no memorising or improvising. Skills build up over four stages."],
    ["Mỗi ngày mất bao lâu?", "Khoảng 5 phút: đọc lướt kịch bản, ghi 90 giây, xem nhận xét.", "How long does it take each day?", "About five minutes: skim the script, record for 90 seconds, read your feedback."],
    ["Không có camera hoặc ngại lên hình thì sao?", "Bạn có thể chọn chế độ chỉ ghi âm. Mọi bản ghi đều riêng tư, chỉ bạn xem được.", "What if I don't want to be on camera?", "Choose audio-only mode. Every take is private to you."],
    ["Kịch bản viết bằng ngôn ngữ nào?", "Tiếng Việt, tiếng Anh và khoảng 20 ngôn ngữ khác. Độ dài kịch bản được tính theo nhịp nói tự nhiên của từng ngôn ngữ để vừa 90 giây.", "Which languages are supported?", "Vietnamese, English and about 20 more. Script length follows each language's natural speaking pace so it fits 90 seconds."],
    ["Bỏ lỡ một ngày thì sao?", "Lộ trình chờ bạn: bài tiếp theo vẫn mở, chỉ chuỗi ngày liên tiếp được tính lại từ đầu.", "What if I miss a day?", "Your plan waits: the next lesson stays open, only your streak restarts."],
    ["Có miễn phí không?", "Có. Gói miễn phí gồm đủ lộ trình 30 ngày, kịch bản mỗi ngày, teleprompter và nhận xét AI cho bản ghi đầu tiên. Pro mở nhận xét AI cho mọi bản ghi.", "Is it free?", "Yes. The free plan includes the full 30-day plan, daily scripts, the teleprompter and AI feedback on your first take. Pro unlocks AI feedback on every take."],
  ];
  return (
    <section className="landing-section faq landing-faq" aria-labelledby="landing-faq-title">
      <h2 id="landing-faq-title">{t("Câu hỏi thường gặp", "Questions")}</h2>
      {items.map(([viQ, viA, enQ, enA]) => (
        <details key={enQ}><summary>{t(viQ, enQ)}</summary><p>{t(viA, enA)}</p></details>
      ))}
    </section>
  );
}

export function Landing() {
  const t = useT();
  const locale = useLocale();
  const { signedIn } = useSession();
  const startHref = signedIn ? "/dashboard" : "/login";
  const steps = [
    { icon: <UserIcon size={22} />, vi: ["Kể về bạn", "Trả lời 4 câu hỏi ngắn hoặc dán hồ sơ từ ChatGPT, Claude. AI dựng hồ sơ nói của riêng bạn."], en: ["Tell us about you", "Answer four short questions or paste a profile from ChatGPT or Claude. AI builds your speaking profile."] },
    { icon: <ScrollTextIcon size={22} />, vi: ["Nhận lộ trình 30 ngày", "Mỗi ngày một chủ đề từ chính công việc, câu chuyện và quan điểm của bạn, kèm kịch bản 90 giây."], en: ["Get a 30-day plan", "One topic a day from your own work, stories and opinions, each with a 90-second script."] },
    { icon: <CameraIcon size={22} />, vi: ["Ghi 90 giây, nhận nhận xét", "Teleprompter cuộn theo giọng bạn. AI đo tốc độ, từ đệm, ngắt quãng và gợi ý bài tập cho lần sau."], en: ["Record 90 seconds, get feedback", "The teleprompter follows your voice. AI measures pace, fillers and pauses and suggests drills for next time."] },
  ];
  const features = [
    { icon: <WaveIcon size={22} />, vi: ["Teleprompter theo giọng nói", "Chữ cuộn khi bạn nói và dừng khi bạn ngừng. Không hợp trình duyệt? Chuyển sang cuộn theo nhịp 90 giây."], en: ["Voice-following teleprompter", "Text scrolls as you speak and holds when you pause. Prefer a steady scroll? Switch to a 90-second pace."] },
    { icon: <TargetIcon size={22} />, vi: ["Nhận xét có số liệu", "Tốc độ so với mục tiêu, số từ đệm, ngắt quãng dài, mức bám kịch bản — kèm 3 gợi ý và bài tập cụ thể."], en: ["Feedback with numbers", "Pace against target, filler words, long pauses and script coverage — plus three specific drills."] },
    { icon: <ChartIcon size={22} />, vi: ["Thấy mình tiến bộ", "Biểu đồ qua từng ngày và so sánh Ngày 1 với lần ghi mới nhất, xem cạnh nhau."], en: ["See your progress", "Charts across the days and your day 1 take side by side with your latest."] },
    { icon: <ShieldIcon size={22} />, vi: ["Riêng tư mặc định", "Bản ghi chỉ phát trong tài khoản của bạn, không có đường dẫn công khai. Tải xuống bất cứ lúc nào."], en: ["Private by default", "Takes only play inside your account, never on public links. Download them any time."] },
  ];

  return (
    <main className="landing">
      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="eyebrow">{t("Thử thách 30 ngày nói trước camera", "The 30-day on-camera challenge")}</span>
          <h1>{t("90 giây mỗi ngày. 30 ngày sau, bạn nói tự tin trước camera.", "90 seconds a day. In 30 days, you'll speak on camera with confidence.")}</h1>
          <p className="landing-lead">{t(
            "Kịch bản viết riêng từ câu chuyện của bạn, teleprompter cuộn theo giọng nói, và AI nhận xét tốc độ, từ đệm, ngắt quãng sau mỗi lần ghi.",
            "Scripts written from your own story, a teleprompter that follows your voice, and AI feedback on pace, fillers and pauses after you record.",
          )}</p>
          <div className="row landing-ctas">
            <Link className="button button-primary button-lg" href={startHref}>{signedIn ? t("Tiếp tục luyện tập", "Continue practising") : t("Bắt đầu miễn phí", "Start free")}<ArrowRightIcon /></Link>
            <Link className="button button-secondary button-lg" href="#how-it-works">{t("Xem cách hoạt động", "See how it works")}</Link>
          </div>
          <ul className="landing-trust">
            <li><CheckIcon size={16} />{t("Miễn phí, không cần thẻ", "Free, no card needed")}</li>
            <li><ClockIcon size={16} />{t("5 phút mỗi ngày", "5 minutes a day")}</li>
            <li><MicrophoneIcon size={16} />{t("Video hoặc chỉ âm thanh", "Video or audio only")}</li>
          </ul>
        </div>
        <HeroPreview />
      </section>

      <section id="how-it-works" className="landing-section" aria-labelledby="how-title">
        <span className="eyebrow">{t("Cách hoạt động", "How it works")}</span>
        <h2 id="how-title">{t("Từ “không biết nói gì” đến một thói quen mỗi ngày", "From “what do I even say” to a daily habit")}</h2>
        <ol className="landing-steps">
          {steps.map((step, index) => (
            <li key={step.en[0]} className="card">
              <span className="landing-step-icon">{step.icon}</span>
              <span className="landing-step-number">{t(`Bước ${index + 1}`, `Step ${index + 1}`)}</span>
              <h3>{t(step.vi[0], step.en[0])}</h3>
              <p>{t(step.vi[1], step.en[1])}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing-section" aria-labelledby="journey-title">
        <span className="eyebrow">{t("Lộ trình", "The journey")}</span>
        <h2 id="journey-title">{t("4 chặng, mỗi chặng một kỹ năng", "Four stages, one skill each")}</h2>
        <div className="journey">
          {JOURNEY_STAGES.map((stage) => (
            <article key={stage.week} className="journey-step">
              <span className="journey-week">{`Week ${stage.week}`}</span>
              <h3>{stage.title}</h3>
              <p>{stage.hint}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section" aria-labelledby="features-title">
        <span className="eyebrow">{t("Bạn nhận được gì", "What you get")}</span>
        <h2 id="features-title">{t("Mọi thứ để luyện nói một mình mà vẫn có người kèm", "Everything to practise alone — with a coach beside you")}</h2>
        <div className="landing-features">
          {features.map((feature) => (
            <article key={feature.en[0]} className="card landing-feature">
              <span className="landing-step-icon">{feature.icon}</span>
              <h3>{t(feature.vi[0], feature.en[0])}</h3>
              <p>{t(feature.vi[1], feature.en[1])}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section landing-pricing" aria-labelledby="landing-pricing-title">
        <span className="eyebrow">{t("Bảng giá", "Pricing")}</span>
        <h2 id="landing-pricing-title">{t("Bắt đầu miễn phí, nâng cấp khi bạn sẵn sàng", "Start free, upgrade when you're ready")}</h2>
        <div className="landing-plans">
          <article className="card">
            <h3>{t("Miễn phí", "Free")}</h3>
            <p className="landing-plan-price">{locale === "vi" ? "0₫" : "$0"}</p>
            <p>{t("Lộ trình 30 ngày, kịch bản mỗi ngày, teleprompter, nhận xét AI cho bản ghi đầu tiên, 1 GB.", "30-day plan, daily scripts, teleprompter, AI feedback on your first take, 1 GB.")}</p>
          </article>
          <article className="card is-pro">
            <h3><SparkleIcon size={16} />Pro</h3>
            <p className="landing-plan-price">{locale === "vi" ? formatVnd(PLANS.monthly.vnd) : formatUsd(PLANS.monthly.usd)}<span>{t("/tháng", "/month")}</span></p>
            <p>{t(`Nhận xét AI cho mọi bản ghi, biểu đồ tiến bộ, 50 GB. Hoặc ${formatVnd(PLANS.yearly.vnd)}/năm.`, `AI feedback on every take, progress charts, 50 GB. Or ${formatUsd(PLANS.yearly.usd)}/year.`)}</p>
          </article>
        </div>
        <Link className="button button-quiet" href="/pricing">{t("Xem chi tiết bảng giá", "See full pricing")}<ArrowRightIcon size={16} /></Link>
      </section>

      <LandingFaq />

      <section className="landing-final">
        <h2>{t("Bài đầu tiên chỉ mất 90 giây.", "Your first session takes 90 seconds.")}</h2>
        <p>{t("Không cần hoàn hảo. Chỉ cần bắt đầu.", "You don't need to be perfect. Just begin.")}</p>
        <Link className="button button-primary button-lg" href={startHref}>{signedIn ? t("Tiếp tục luyện tập", "Continue practising") : t("Bắt đầu miễn phí", "Start free")}<ArrowRightIcon /></Link>
      </section>

      <footer className="landing-footer">
        <span className="brand"><span className="brand-mark" aria-hidden="true">30</span>Speak 30 Days</span>
        <nav aria-label={t("Liên kết", "Links")}>
          <Link href="/pricing">{t("Bảng giá", "Pricing")}</Link>
          <Link href="/login">{t("Đăng nhập", "Sign in")}</Link>
        </nav>
        <span className="faint">© 2026 Speak 30 Days</span>
      </footer>
    </main>
  );
}
