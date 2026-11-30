import type { BillingPlan } from "@/lib/billing/plans";
import { SessionBar } from "./ui/session-bar";
import { VietQrPayment } from "./vietqr-payment";

/**
 * The VietQR artboard, shown only to visitors in Vietnam. Drawn for the phone only, so a large window
 * shows it in the centred phone column.
 */
export function VietQrScreen({ plan, amount, term }: { plan: BillingPlan; amount: string; term: string }) {
  return (
    <div className="s30 phone phone-column">
      <SessionBar backHref="/pro" backLabel="Pro" />

      <main className="screen" style={{ "--gap": "22px", paddingTop: "4px", paddingBottom: "20px" }}>
        <h1 className="display d-m">Scan to pay.</h1>

        {/* Keyed by period: another period is another order, so it starts afresh. */}
        <VietQrPayment key={plan} plan={plan} amount={amount} term={term} />

        <ol className="list vq-steps" style={{ marginTop: "auto" }} aria-label="Three steps to pay">
          <li><span className="index" aria-hidden="true">1</span>Open your banking app and scan the code.</li>
          <li><span className="index" aria-hidden="true">2</span>Check the amount and the note.</li>
          <li><span className="index" aria-hidden="true">3</span>Confirm. Pro turns on in seconds.</li>
        </ol>
      </main>
    </div>
  );
}
