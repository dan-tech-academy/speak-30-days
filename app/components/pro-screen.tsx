import Link from "./ui/link";
import type { ReactNode } from "react";
import type { BillingPlan } from "@/lib/billing/plans";
import { Fold } from "./ui/fold";
import { CheckIcon, ChevronLeftIcon } from "./ui/icons";
import { SessionBar } from "./ui/session-bar";
import { ProActions, ProPeriod, ProPrice } from "./pro-plans";
import { RevealText } from "./reveal-text";
import type { ProPlanCopy } from "./pro-view";

const YES = (
  <>
    <CheckIcon className="is-s" />
    <span className="sr-only">Yes</span>
  </>
);

/** The comparison rows. The phone breaks two features over two lines; the large screen does not. */
const COMPARISON: ReadonlyArray<{ feature: ReactNode; phoneFeature?: ReactNode; free: ReactNode; pro: ReactNode }> = [
  { feature: "A script every day for 30, 60 or 90 days", phoneFeature: <>A script every day<br />for 30, 60 or 90 days</>, free: YES, pro: YES },
  { feature: "Record any day", free: "Day by day", pro: YES },
  { feature: "Voice-following teleprompter, video or audio", free: YES, pro: YES },
  { feature: "Self-rating after every take", free: YES, pro: YES },
  { feature: "AI coach feedback", free: "First take", pro: "Every take" },
  { feature: "Timeline marked with fillers and pauses", free: "First take", pro: "Every take" },
  { feature: "AI help with your script", free: "No", pro: YES },
  { feature: "Progress charts from AI measurements", free: "Day 1 only", pro: "Every day" },
  { feature: "Journeys at the same time", phoneFeature: <>Journeys at<br />the same time</>, free: "1", pro: "Unlimited" },
  { feature: "Storage", free: "100 MB", pro: "Unlimited" },
];

/** "Free and Pro compared", with the column widths of each size. */
function Comparison({ size }: { size: "phone" | "desk" }) {
  const phone = size === "phone";
  return (
    <table className="pr-cmp">
      <caption className="sr-only">Free and Pro compared</caption>
      <thead>
        <tr>
          <th scope="col"><span className="sr-only">What you get</span></th>
          <th scope="col" style={{ width: phone ? "80px" : "120px" }}>Free</th>
          {/* The Pro column's name catches the light now and then, as the way to Pro does. */}
          <th scope="col" className="is-pro" style={{ width: phone ? "92px" : "132px" }}><span className="m-shine">Pro</span></th>
        </tr>
      </thead>
      <tbody>
        {COMPARISON.map((row, index) => (
          <tr key={index}>
            <th scope="row">{phone ? (row.phoneFeature ?? row.feature) : row.feature}</th>
            <td>{row.free}</td>
            <td className="is-pro">{row.pro}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The questions about Pro; the VietQR one only where VietQR is offered. */
function Questions({ vietqr }: { vietqr: boolean }) {
  return (
    <section aria-label="Questions about Pro">
      <Fold summary="What happens to my recordings when Pro ends?" className="pr-fold">
        <div className="fold-body small muted">They stay. Storage goes back to 100&nbsp;MB. If you use more, delete some or renew before you save new takes.</div>
      </Fold>
      {vietqr && (
        <Fold summary="What if I pay by VietQR more than once?" className="pr-fold">
          <div className="fold-body small muted">Each payment is added after your current end date. You lose no Pro days.</div>
        </Fold>
      )}
      <Fold summary="Are my recordings private?" className="pr-fold">
        <div className="fold-body small muted">Yes. Recordings play only in your account, with no public link. To write feedback, the audio is transcribed by Cloudflare Workers AI and reviewed by Anthropic Claude.</div>
      </Fold>
    </section>
  );
}

const TITLE = "The AI coach listens to every take.";

/**
 * The Pro screen: Pro below 900px and DeskPro from 900px, or ProVietnam and DeskProVietnam when `vietqr`
 * is on (the VietQR price line, "Pay by VietQR", the prepaid sentence and the VietQR question). Both sizes
 * keep only the back link to Me, with no tabs. On a large screen the title, period switch, price, actions
 * and terms are on the left, the comparison and the questions on the right. ProError and DeskProError add
 * the line above "Go Pro" when the payment page could not open, here or from "Manage" on Me.
 */
export function ProScreen({
  plans,
  savingsPercent,
  vietqr,
  polarReturn,
  portalFailed,
}: {
  plans: Record<BillingPlan, ProPlanCopy>;
  savingsPercent: number;
  vietqr: boolean;
  polarReturn: boolean;
  /** "Manage" on Me could not open the billing portal. */
  portalFailed: boolean;
}) {
  return (
    <ProPeriod plans={plans} savingsPercent={savingsPercent} vietqr={vietqr} polarReturn={polarReturn} portalFailed={portalFailed}>
      <div className="s30 phone only-phone">
        <SessionBar backHref="/me" backLabel="Me" />

        <main className="screen" style={{ "--gap": "24px", paddingTop: "8px", paddingBottom: "28px" }}>
          <h1 className="display d-l"><RevealText text={TITLE} /></h1>
          <ProPrice size="phone" />
          <Comparison size="phone" />
          <ProActions />
          <Questions vietqr={vietqr} />
        </main>
      </div>

      <div className="s30 only-desk">
        <div className="pv-page">
          <header className="pv-top">
            <Link className="btn btn-quiet btn-sm" href="/me">
              <ChevronLeftIcon className="is-s" />
              Me
            </Link>
          </header>

          <main className="a-main">
            <div className="pv-cols">
              <div className="stack" style={{ "--gap": "24px" }}>
                <h1 className="display pv-title"><RevealText text={TITLE} /></h1>
                <ProPrice size="desk" />
                <ProActions />
              </div>

              <div className="stack" style={{ "--gap": "24px" }}>
                <Comparison size="desk" />
                <Questions vietqr={vietqr} />
              </div>
            </div>
          </main>
        </div>
      </div>
    </ProPeriod>
  );
}
