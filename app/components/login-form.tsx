"use client";

import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
import { CODE_LENGTH, enterDigits, pathAfterSignIn, safeNextPath } from "@/lib/onboarding-flow";
import { clearJourneyDraft } from "./onboarding-draft";
import { Brand } from "./ui/app-bar";
import { CheckIcon, ChevronLeftIcon } from "./ui/icons";

/** The server sends a new code at most every 30 seconds. */
const RESEND_SECONDS = 30;
const NO_DIGITS: readonly string[] = Array<string>(CODE_LENGTH).fill("");

const titleStyle = { fontSize: "40px", lineHeight: "1.08", letterSpacing: "-.032em" };
const slateStyle = { flex: "1 1 auto", justifyContent: "flex-end", padding: "26px 22px" };

/**
 * Sign-in (Login artboard): the email first, then the 6-digit code sent to it. A failed request keeps
 * the screen as it is; the error states are not drawn yet.
 */
export function LoginForm() {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState<readonly string[]>(NO_DIGITS);
  const [focused, setFocused] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  // Until the page is interactive the form would submit natively, putting the address in the URL and
  // losing `next`; its action stays disabled until then (the kit draws a disabled button unchanged).
  const [interactive, setInteractive] = useState(false);
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  // The code last sent for checking; a refused code is not sent again until it changes.
  const submitted = useRef("");

  useEffect(() => setInteractive(true), []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (step === "code") boxes.current[0]?.focus();
  }, [step]);

  async function requestCode(address: string) {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/auth/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: address }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      // A code sent less than 30 seconds ago is still valid, so the code step opens for it too.
      if (response.ok || result.error === "rate_limited") {
        setEmail(address);
        setDigits(NO_DIGITS);
        submitted.current = "";
        setCooldown(RESEND_SECONDS);
        setStep("code");
      }
    } catch {
      // Offline: the screen stays as it is and the person can send again.
    } finally {
      setBusy(false);
    }
  }

  async function verify(code: string) {
    if (busy || code.length !== CODE_LENGTH || submitted.current === code) return;
    submitted.current = code;
    setBusy(true);
    try {
      const response = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const result = await response.json().catch(() => ({})) as { has_plan?: boolean };
      if (!response.ok) {
        // A server failure says nothing about the code, so the same code may be sent again.
        if (response.status >= 500) submitted.current = "";
        setBusy(false);
        boxes.current[CODE_LENGTH - 1]?.focus();
        return;
      }
      // A draft left in this tab belongs to whoever set it up; the account signing in starts afresh.
      clearJourneyDraft();
      const next = safeNextPath(new URLSearchParams(window.location.search).get("next"), window.location.origin);
      window.location.assign(pathAfterSignIn(next, Boolean(result.has_plan)));
    } catch {
      submitted.current = "";
      setBusy(false);
    }
  }

  function enter(index: number, typed: string) {
    const result = enterDigits(digits, index, typed);
    setDigits(result.digits);
    boxes.current[result.focus]?.focus();
    const code = result.digits.join("");
    if (code.length === CODE_LENGTH) void verify(code);
  }

  function onDigitKey(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (/^\d$/.test(event.key)) {
      // A digit typed over a filled box replaces it, wherever the caret stands in the box.
      event.preventDefault();
      enter(index, event.key);
    } else if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      enter(index - 1, "");
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      boxes.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < CODE_LENGTH - 1) {
      event.preventDefault();
      boxes.current[index + 1]?.focus();
    }
  }

  function onDigitPaste(event: ClipboardEvent<HTMLInputElement>, index: number) {
    event.preventDefault();
    enter(index, event.clipboardData.getData("text"));
  }

  function onSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Read from the form, so an address typed before the page finished loading still counts.
    const address = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    if (address) void requestCode(address);
  }

  function onConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const empty = digits.findIndex((digit) => !digit);
    if (empty >= 0) boxes.current[empty]?.focus();
    else void verify(digits.join(""));
  }

  // The box being typed in; while none has focus, the next empty box shows where typing goes on.
  const firstEmpty = digits.findIndex((digit) => !digit);
  const active = focused ?? (firstEmpty >= 0 ? firstEmpty : null);

  return (
    <div className="s30 phone phone-column">
      <header className="appbar">
        <Brand href="/" />
        {step === "code" && (
          <button className="btn btn-quiet btn-sm" type="button" onClick={() => setStep("email")} style={{ marginRight: "-12px" }}>
            <ChevronLeftIcon className="is-s" />Use another email
          </button>
        )}
      </header>

      <main className="screen" style={{ paddingTop: "6px" }}>
        {step === "email" && (
          <form className="login-step" onSubmit={onSend}>
            <section className="slate is-studio stack" style={slateStyle} aria-labelledby="login-title">
              <h1 id="login-title" className="display" style={titleStyle}>Day 1 starts with an email.</h1>
            </section>

            <div className="field">
              <label className="field-label" htmlFor="email">Email</label>
              <input className="input" id="email" name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={email} />
            </div>

            <button className="btn btn-air btn-lg btn-block" type="submit" disabled={!interactive || busy}>Send sign-in code</button>

            <ul className="card stack login-facts" style={{ "--gap": "12px", padding: "18px 20px" }}>
              <li><CheckIcon />A journey written for you</li>
              <li><CheckIcon />AI feedback on your first take, free</li>
              <li><CheckIcon />Private recordings, only you can watch</li>
            </ul>
          </form>
        )}

        {step === "code" && (
          <form className="login-step" onSubmit={onConfirm}>
            <section className="slate is-studio stack" style={slateStyle} aria-labelledby="code-title">
              <h1 id="code-title" className="display" style={titleStyle}>Check your inbox.</h1>
            </section>

            <p className="muted">We sent a 6-digit code to <span className="strong">{email}</span>. It is valid for 10 minutes.</p>

            <div className="field">
              <p className="field-label" id="code-label">Sign-in code</p>
              {/* The boxes take any text and keep its digits, one per box: a one-character limit
                  would cut a filled-in or pasted "481 902" down to its first digit. */}
              <div className="otp login-code" role="group" aria-labelledby="code-label">
                {digits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(element) => { boxes.current[index] = element; }}
                    className={index === active ? "is-on" : undefined}
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? "one-time-code" : undefined}
                    aria-label={`Digit ${index + 1}`}
                    value={digit}
                    onChange={(event) => enter(index, event.target.value)}
                    onKeyDown={(event) => onDigitKey(event, index)}
                    onPaste={(event) => onDigitPaste(event, index)}
                    onFocus={(event) => {
                      setFocused(index);
                      event.target.select();
                    }}
                    onBlur={() => setFocused((current) => (current === index ? null : current))}
                  />
                ))}
              </div>
            </div>

            <div className="stack" style={{ "--gap": "4px" }}>
              <button className="btn btn-air btn-lg btn-block" type="submit" disabled={busy}>Confirm and continue</button>
              <button
                className="btn btn-quiet btn-block"
                type="button"
                disabled={cooldown > 0 || busy}
                style={cooldown > 0 ? { color: "var(--ink-3)", cursor: "default" } : undefined}
                onClick={() => void requestCode(email)}
              >
                {cooldown > 0 ? `Resend in ${cooldown} ${cooldown === 1 ? "second" : "seconds"}` : "Resend code"}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
