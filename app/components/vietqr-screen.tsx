import Link from "./ui/link";
import type { BillingPlan } from "@/lib/billing/plans";
import { ChevronLeftIcon } from "./ui/icons";
import { SessionBar } from "./ui/session-bar";
import { RevealText } from "./reveal-text";
import { VietQrCode, VietQrDetails, VietQrNote, VietQrPayment, VietQrStatus } from "./vietqr-payment";

function Steps({ style }: { style?: { marginTop: string } }) {
  return (
    <ol className="list vq-steps" style={style} aria-label="Three steps to pay">
      <li><span className="index" aria-hidden="true">1</span>Open your banking app and scan the code.</li>
      <li><span className="index" aria-hidden="true">2</span>Check the amount and the note.</li>
      <li><span className="index" aria-hidden="true">3</span>Confirm. Pro turns on in seconds.</li>
    </ol>
  );
}

/**
 * The VietQR screen, shown only to visitors in Vietnam: VietQR below 900px and DeskVietQR from 900px,
 * with only the back link to Pro. On a large screen the code and the amount are on the left, the
 * transfer note, the waiting status and the steps on the right. When the order cannot be created
 * (VietQRError), the tile shows the crossed-out code, and the line with "Try again" takes the place of
 * the note, the status and the steps: under the amount on the phone, at the top of the right column on
 * a large screen.
 */
export function VietQrScreen({ plan, amount, term }: { plan: BillingPlan; amount: string; term: string }) {
  return (
    // Keyed by period: another period is another order, so it starts afresh.
    <VietQrPayment key={plan} plan={plan}>
      <div className="s30 phone only-phone">
        <SessionBar backHref="/pro" backLabel="Pro" />

        <main className="screen" style={{ "--gap": "22px", paddingTop: "4px", paddingBottom: "20px" }}>
          <h1 className="display d-m"><RevealText text="Scan to pay." /></h1>

          <div className="stack" style={{ "--gap": "16px", alignItems: "center" }}>
            <VietQrCode />
            <div className="stack center" style={{ "--gap": "4px" }}>
              <p className="num" style={{ fontSize: "44px" }}>{amount}</p>
              <p className="small muted">{term}</p>
            </div>
          </div>

          <VietQrDetails>
            <VietQrNote size="phone" />

            <VietQrStatus size="phone" />

            <Steps style={{ marginTop: "auto" }} />
          </VietQrDetails>
        </main>
      </div>

      <div className="s30 only-desk">
        <div className="vq-page">
          <header className="pv-top">
            <Link className="btn btn-quiet btn-sm" href="/pro">
              <ChevronLeftIcon className="is-s" />
              Pro
            </Link>
          </header>

          <main className="a-main stack" style={{ "--gap": "28px" }}>
            <h1 className="display" style={{ fontSize: "40px" }}><RevealText text="Scan to pay." /></h1>

            <div className="vq-cols">
              <div className="stack" style={{ "--gap": "20px" }}>
                <VietQrCode />
                <div className="stack" style={{ "--gap": "4px" }}>
                  <p className="num" style={{ fontSize: "52px" }}>{amount}</p>
                  <p className="small muted">{term}</p>
                </div>
              </div>

              <div className="stack" style={{ "--gap": "22px" }}>
                <VietQrDetails>
                  <VietQrNote size="desk" />

                  <VietQrStatus size="desk" />

                  <Steps />
                </VietQrDetails>
              </div>
            </div>
          </main>
        </div>
      </div>
    </VietQrPayment>
  );
}
