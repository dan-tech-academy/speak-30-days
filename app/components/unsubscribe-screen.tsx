"use client";

import { useRef, useState } from "react";
import { AppBar, Brand } from "./ui/app-bar";
import { ErrorLine } from "./ui/error-line";
import { RevealText } from "./reveal-text";

// The line above "Turn off reminders" when the request failed; the no-break space keeps "Please retry." on one line.
const NOT_TURNED_OFF = "Couldn’t turn off reminders. Please retry.";

/**
 * Unsubscribe below 900px and DeskUnsubscribe from 900px: the page that the reminder email's "Turn off
 * reminders" link opens. Mail scanners open links, so it asks first; the button turns reminders off for
 * the account that the link's token names, and the page then says so, without the address. The design
 * draws no failure, so a failed request leaves the question in place, with the app's error line right
 * above the button until the next try. Without a token (an address typed by hand) the button is
 * disabled, as before. The large screen's ids differ from the phone markup's, which is on the same page.
 */
export function UnsubscribeScreen({ token }: { token: string }) {
  const [off, setOff] = useState(false);
  const sending = useRef(false);
  // Shown on the button while the request is out.
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function turnOff() {
    if (!token || sending.current) return;
    sending.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch(`/api/reminders/unsubscribe?token=${encodeURIComponent(token)}`, { method: "POST" });
      if (!response.ok) throw new Error(`The unsubscribe route answered ${response.status}`);
      setOff(true);
    } catch (error) {
      console.error("Turning off reminders failed", error);
      setFailed(true);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const failure = failed && <ErrorLine>{NOT_TURNED_OFF}</ErrorLine>;

  return (
    <>
      <div className="s30 phone only-phone">
        <AppBar brandHref="/" />

        <main className="screen" style={{ "--gap": "14px", paddingTop: "6px", paddingBottom: "16px" }}>
          {off ? (
            // Reminders off: the tile's studio light goes out (m-dim) as its words come into focus.
            <section className="slate is-studio m-lit m-dim" role="status" aria-labelledby="un-done">
              <h1 id="un-done" className="display d-m"><RevealText text="Reminders are off." /></h1>
            </section>
          ) : (
            <section className="slate is-studio stack m-lit" style={{ "--gap": "18px" }} aria-labelledby="un-title">
              <h1 id="un-title" className="display d-m"><RevealText text="Turn off reminders?" /></h1>
              {failure}
              <button className="btn btn-air btn-lg btn-block" type="button" disabled={!token} aria-busy={busy || undefined} onClick={() => void turnOff()}>
                Turn off reminders
              </button>
            </section>
          )}
        </main>
      </div>

      <div className="s30 only-desk">
        <div className="sys-page">
          <header className="a-top">
            <Brand href="/" />
          </header>

          <main className="a-main">
            <div className="sys-tiles">
              {off ? (
                <section className="slate is-studio a-tile m-lit m-dim" role="status" aria-labelledby="dun-done">
                  <h1 id="dun-done" className="display a-tile-title"><RevealText text="Reminders are off." /></h1>
                </section>
              ) : (
                <section className="slate is-studio a-tile m-lit" aria-labelledby="dun-title">
                  <h1 id="dun-title" className="display a-tile-title"><RevealText text="Turn off reminders?" /></h1>
                  {failure}
                  <button className="btn btn-air btn-lg a-tile-go" type="button" disabled={!token} aria-busy={busy || undefined} onClick={() => void turnOff()}>
                    Turn off reminders
                  </button>
                </section>
              )}
            </div>
          </main>
        </div>
      </div>
    </>
  );
}
