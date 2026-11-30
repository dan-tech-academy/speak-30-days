import type { ReactNode } from "react";
import type { BillingPlan } from "@/lib/billing/plans";
import { Fold } from "./ui/fold";
import { CheckIcon } from "./ui/icons";
import { SessionBar } from "./ui/session-bar";
import { ProPlans } from "./pro-plans";
import type { ProPlanCopy } from "./pro-view";

const YES = (
  <>
    <CheckIcon className="is-s" />
    <span className="sr-only">Yes</span>
  </>
);

const COMPARISON: ReadonlyArray<{ feature: ReactNode; free: ReactNode; pro: ReactNode }> = [
  { feature: <>A script every day<br />for 30, 60 or 90 days</>, free: YES, pro: YES },
  { feature: "Voice-following teleprompter, video or audio", free: YES, pro: YES },
  { feature: "Self-rating after every take", free: YES, pro: YES },
  { feature: "AI coach feedback", free: "First take", pro: "Every take" },
  { feature: "Timeline marked with fillers and pauses", free: "First take", pro: "Every take" },
  { feature: "Progress charts from AI measurements", free: "Day 1 only", pro: "Every day" },
  { feature: <>Journeys at<br />the same time</>, free: "1", pro: "Unlimited" },
  { feature: "Storage", free: "1 GB", pro: "50 GB" },
];

function Comparison() {
  return (
    <table className="pr-cmp">
      <caption className="sr-only">Free and Pro compared</caption>
      <thead>
        <tr>
          <th scope="col"><span className="sr-only">What you get</span></th>
          <th scope="col" style={{ width: "80px" }}>Free</th>
          <th scope="col" className="is-pro" style={{ width: "92px" }}>Pro</th>
        </tr>
      </thead>
      <tbody>
        {COMPARISON.map((row, index) => (
          <tr key={index}>
            <th scope="row">{row.feature}</th>
            <td>{row.free}</td>
            <td className="is-pro">{row.pro}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * The Pro artboard, and ProVietnam when `vietqr` is on: the VietQR price line, "Pay by VietQR", the
 * prepaid sentence and the VietQR question. Drawn for the phone only, so a large window shows it in
 * the centred phone column.
 */
export function ProScreen({
  plans,
  savingsPercent,
  vietqr,
  polarReturn,
}: {
  plans: Record<BillingPlan, ProPlanCopy>;
  savingsPercent: number;
  vietqr: boolean;
  polarReturn: boolean;
}) {
  return (
    <div className="s30 phone phone-column">
      <SessionBar backHref="/me" backLabel="Me" />

      <main className="screen" style={{ "--gap": "24px", paddingTop: "8px", paddingBottom: "28px" }}>
        <h1 className="display d-l">The AI coach listens to every take.</h1>

        <ProPlans
          plans={plans}
          savingsPercent={savingsPercent}
          vietqr={vietqr}
          polarReturn={polarReturn}
          comparison={<Comparison />}
        />

        <section aria-label="Questions about Pro">
          <Fold summary="What happens to my recordings when Pro ends?" className="pr-fold">
            <div className="fold-body small muted">They stay. Storage goes back to 1&nbsp;GB. If you use more, delete some or renew before you save new takes.</div>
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
      </main>
    </div>
  );
}
