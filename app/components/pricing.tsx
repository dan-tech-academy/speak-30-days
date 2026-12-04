import type { ProView } from "@/lib/journeys";
import { MarketingFooter, MarketingNav, QuestionList, startHref, type Question } from "./landing-shell";
import { PricingPlans } from "./pricing-plans";
import { vietQrShown } from "./pro-view";

/* The pricing page (Pricing.dc.html; PricingVietnam.dc.html for a visitor in Vietnam, who also
   gets the VietQR amount, its action, its terms and its question). */

const COMPARISON = [
  { feature: "A script every day for 30, 60 or 90 days", free: "Yes", pro: "Yes" },
  { feature: "Record any day", free: "Day by day", pro: "Yes" },
  { feature: "Voice-following teleprompter, video or audio", free: "Yes", pro: "Yes" },
  { feature: "Self-rating after every take", free: "Yes", pro: "Yes" },
  { feature: "AI coach feedback", free: "First take", pro: "Every take" },
  { feature: "Timeline marked with fillers and pauses", free: "First take", pro: "Every take" },
  { feature: "AI help with your script", free: "No", pro: "Yes" },
  { feature: "Progress charts from AI measurements", free: "Day 1 only", pro: "Every day" },
  { feature: "Journeys at the same time", free: "1", pro: "Unlimited" },
  { feature: "Storage", free: "100 MB", pro: "Unlimited" },
];

function billingQuestions(vietqr: boolean): Question[] {
  return [
    { question: "How do I pay?", answer: vietqr ? "By card through Polar, or by VietQR bank transfer in VND." : "By card, through Polar." },
    ...(vietqr ? [{ question: "What if I pay by VietQR more than once?", answer: "Each payment adds time after your current end date." }] : []),
    { question: "What happens to my recordings when Pro ends?", answer: "They stay. Storage returns to 100 MB, so delete some or renew to save new takes." },
    { question: "Are my recordings private?", answer: "Yes. Only your account can play them. Audio is transcribed by Cloudflare Workers AI and reviewed by Anthropic Claude." },
  ];
}

export function Pricing({ view }: { view: ProView }) {
  const signedIn = view.membership !== null;
  const start = startHref(signedIn);
  // As on the Pro screen: Vietnam only, and not for someone whose card subscription already runs
  const vietqr = vietQrShown(view);
  return (
    <div className="s30 is-white">

      <div className="w-wrap">
        <MarketingNav page="pricing" signInHref={start} />
        <PricingPlans prices={view.prices} savingsPercent={view.yearly_savings_percent} vietqr={vietqr} signedIn={signedIn} />
      </div>

      <section className="w-band is-gray" style={{ marginTop: "120px" }} aria-labelledby="compare-title">
        <div className="w-wrap">
          <div className="w-head is-center">
            <h2 id="compare-title" className="display w-h2">Pro helps you be Pro</h2>
          </div>
          <table className="w-table">
            <thead><tr><th scope="col"><span className="sr-only">Feature</span></th><th scope="col">Free</th><th scope="col">Pro</th></tr></thead>
            <tbody>
              {COMPARISON.map((row, index) => <tr key={row.feature} style={{ "--r": index }}><th scope="row">{row.feature}</th><td>{row.free}</td><td>{row.pro}</td></tr>)}
            </tbody>
          </table>
        </div>
      </section>

      <section className="w-band" aria-labelledby="pfaq-title">
        <div className="w-wrap w-faq">
          <h2 id="pfaq-title" className="display w-h2">Billing questions</h2>
          <QuestionList questions={billingQuestions(vietqr)} />
        </div>
      </section>

      <MarketingFooter links={[{ href: "/", label: "Home" }, { href: start, label: "Sign in" }]} />

    </div>
  );
}
