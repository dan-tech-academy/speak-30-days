"use client";

import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
import {
  CODE_LENGTH, RESEND_SECONDS, enterDigits, lastCodeWorks, pathAfterSignIn, refusedCode, refusedEmail,
  retryAfterSeconds, sendsAtOnce, waitText, type CodeRefusal, type EmailRefusal,
} from "@/lib/onboarding-flow";
import { safeNextPath } from "@/lib/safe-next-path";
import { shakeStyle } from "./motion";
import { clearJourneyDraft } from "./onboarding-draft";
import { RevealText } from "./reveal-text";
import { byWidth, useWideLayout } from "./onboarding-layout";
import { Brand } from "./ui/app-bar";
import { CheckIcon, ChevronLeftIcon } from "./ui/icons";
import { ErrorLine } from "./ui/error-line";

const NO_DIGITS: readonly string[] = Array<string>(CODE_LENGTH).fill("");

const titleStyle = { fontSize: "40px", lineHeight: "1.08", letterSpacing: "-.032em" };
const slateStyle = { flex: "1 1 auto", justifyContent: "flex-end", padding: "26px 22px" };

/** The line under a refused code, as LoginCodeError draws it. */
const REFUSAL_NOTES: Record<CodeRefusal, string> = {
  wrong: "That code isn’t right.",
  expired: "This code no longer works.",
};

/** The line under the address when no code was sent, as LoginEmailError draws it. */
const EMAIL_NOTES: Record<EmailRefusal, string> = {
  invalid: "That email address isn’t valid. Check it, then try again.",
  unsent: "We couldn’t send the code. Try again in a minute.",
};

function errorOf(body: unknown): string | null {
  const error = body && typeof body === "object" ? (body as { error?: unknown }).error : undefined;
  return typeof error === "string" ? error : null;
}

/**
 * Seconds left until a moment, read from the clock on every tick so that a throttled background tab
 * still shows the right number. `start(0)` stops it.
 */
function useCountdown(): [number, (count: number) => void] {
  const [deadline, setDeadline] = useState(0);
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(remaining);
      if (!remaining) setDeadline(0);
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [deadline]);
  const start = useCallback((count: number) => {
    setLeft(Math.max(0, count));
    setDeadline(count > 0 ? Date.now() + count * 1000 : 0);
  }, []);
  return [left, start];
}

/**
 * Sign-in (Login, LoginCodeError, LoginEmailError and their large-screen boards): the email first, then
 * the 6-digit code sent to it. An address the server refuses, or a mail it could not send, is said
 * under the address until the address changes. A wrong code stays in the boxes with "That code isn’t
 * right."; an expired code, or the fifth wrong one, swaps the actions for "Send a new code". A new code
 * asked for too soon or too often leads to the last one while that can still be entered, and "Resend code"
 * counts the wait down; otherwise the email step shows "Too many requests".
 */
export function LoginForm() {
  const wide = useWideLayout();
  const [step, setStep] = useState<"email" | "code">("email");
  // The address as typed, and the address the code was sent to.
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState<readonly string[]>(NO_DIGITS);
  const [focused, setFocused] = useState<number | null>(null);
  const [refusal, setRefusal] = useState<CodeRefusal | null>(null);
  // Why the last address got no code, said under it until it is edited.
  const [emailRefusal, setEmailRefusal] = useState<EmailRefusal | null>(null);
  // The request under way, if any: a code being sent or a code being checked. Every action waits for
  // it, and only the action that started it shows that it is working.
  const [busy, setBusy] = useState<"send" | "verify" | null>(null);
  // Each refused code shakes the boxes once more (the count picks the animation, so it restarts).
  const [shakes, setShakes] = useState(0);
  // Each address the server refuses as invalid shakes the field once more.
  const [addressShakes, setAddressShakes] = useState(0);
  // The code went through: the boxes turn green while the next page loads.
  const [accepted, setAccepted] = useState(false);
  const [sends, setSends] = useState(0);
  const [resendIn, startResend] = useCountdown();
  // "Too many requests": the wait the server gave, shown until it is over or the address changes.
  const [limitSeconds, setLimitSeconds] = useState(0);
  const [limitLeft, startLimit] = useCountdown();
  // Until the page is interactive the form would submit natively, putting the address in the URL and
  // losing `next`; its action stays disabled until then (the kit draws a disabled button unchanged).
  const [interactive, setInteractive] = useState(false);
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  // The code last sent for checking; a refused code is not sent again until it changes.
  const submitted = useRef("");
  // Wrong tries of the current code; the server takes five.
  const wrongTries = useRef(0);

  useEffect(() => setInteractive(true), []);

  // Each code sent opens the boxes empty, with the cursor in the first.
  useEffect(() => {
    if (sends) boxes.current[0]?.focus();
  }, [sends]);

  function refuse(target: string, refusal: EmailRefusal) {
    if (refusal === "invalid") setAddressShakes((count) => count + 1);
    setAddress(target);
    startLimit(0);
    setEmailRefusal(refusal);
    setStep("email");
  }

  /** Opens the boxes, empty, for the code sent to `target`; another can be asked for in `wait` seconds. */
  function openBoxes(target: string, wait: number) {
    setEmail(target);
    setDigits(NO_DIGITS);
    setRefusal(null);
    setEmailRefusal(null);
    submitted.current = "";
    wrongTries.current = 0;
    startLimit(0);
    startResend(wait);
    setStep("code");
    setSends((count) => count + 1);
  }

  async function requestCode(target: string) {
    if (busy) return;
    setBusy("send");
    try {
      const response = await fetch("/api/auth/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: target }),
      });
      const result: unknown = await response.json().catch(() => null);
      const error = response.ok ? null : errorOf(result);
      if (response.ok) {
        openBoxes(target, RESEND_SECONDS);
      } else if (error === "rate_limited") {
        const wait = retryAfterSeconds(result);
        if (!lastCodeWorks(result)) {
          // The email step says how long to wait.
          setAddress(target);
          setEmailRefusal(null);
          setLimitSeconds(wait);
          startLimit(wait);
          setStep("email");
        } else if (step === "code" && refusal !== "expired") {
          // The boxes are open and may be half filled: only the resend waits.
          startResend(wait);
        } else {
          openBoxes(target, wait);
        }
      } else {
        // An address the server does not accept, or a code it did not send for any other reason: the
        // email step says so under the address, which stays as typed. A failed resend returns there too.
        refuse(target, refusedEmail(error) ?? "unsent");
      }
    } catch {
      // No connection: no code was sent either (owner, 2026-11-30).
      refuse(target, "unsent");
    } finally {
      setBusy(null);
    }
  }

  function blurBoxes() {
    const active = document.activeElement;
    if (active instanceof HTMLInputElement && boxes.current.includes(active)) active.blur();
  }

  async function verify(code: string) {
    if (busy || code.length !== CODE_LENGTH || submitted.current === code) return;
    submitted.current = code;
    setBusy("verify");
    try {
      const response = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const result: unknown = await response.json().catch(() => null);
      if (response.ok) {
        // A draft left in this tab belongs to whoever set it up; the account signing in starts afresh.
        clearJourneyDraft();
        const hasPlan = Boolean(result && typeof result === "object" && (result as { has_plan?: unknown }).has_plan === true);
        const next = safeNextPath(new URLSearchParams(window.location.search).get("next"), window.location.origin);
        // The action stays busy until the next page is in, and the boxes turn green while it loads; the next
        // page opens at once (the owner chose no pause to show the code going through).
        setAccepted(true);
        window.location.assign(pathAfterSignIn(next, hasPlan));
        return;
      }
      const error = errorOf(result);
      if (error === "invalid_code") wrongTries.current += 1;
      const refused = refusedCode(error, wrongTries.current);
      if (refused) {
        setShakes((count) => count + 1);
        // The refused code stays in the boxes, none of them tinted, as LoginCodeError draws it.
        setRefusal(refused);
        blurBoxes();
      } else {
        // A server failure says nothing about the code, so the same code may be sent again.
        submitted.current = "";
        boxes.current[CODE_LENGTH - 1]?.focus();
      }
      setBusy(null);
    } catch {
      submitted.current = "";
      setBusy(null);
    }
  }

  function enter(index: number, typed: string) {
    // A code that no longer works is kept only to be read; a new one is asked for instead.
    if (refusal === "expired") return;
    const result = enterDigits(digits, index, typed);
    // A changed code is a new try: the line about the refused one goes.
    if (result.digits.some((digit, position) => digit !== digits[position])) setRefusal(null);
    setDigits(result.digits);
    boxes.current[result.focus]?.focus();
    if (sendsAtOnce(digits, result.digits, typed)) void verify(result.digits.join(""));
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
    const target = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    if (target) void requestCode(target);
  }

  function onConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (refusal === "expired") return;
    const empty = digits.findIndex((digit) => !digit);
    const code = digits.join("");
    // The refused code itself is not sent again: the cursor goes to the boxes to fix it.
    if (empty >= 0 || code === submitted.current) boxes.current[Math.max(empty, 0)]?.focus();
    else void verify(code);
  }

  function backToEmail() {
    setStep("email");
  }

  // The box being typed in shows the tint; while none has focus, the next empty box shows where typing
  // goes on. A refused code shows no tint until a box is chosen to fix it, and an expired one none.
  const firstEmpty = digits.findIndex((digit) => !digit);
  const active = refusal === "expired" ? null
    : refusal === "wrong" ? focused
      : focused ?? (firstEmpty >= 0 ? firstEmpty : null);

  // The field points at either line, as LoginEmailError draws it; only a refused address marks it invalid.
  const invalidAddress = emailRefusal === "invalid";
  const emailField = (
    <div className="field" style={shakeStyle(addressShakes)}>
      <label className="field-label" htmlFor="email">Email</label>
      <input
        className="input"
        id="email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        required
        defaultValue={address}
        aria-invalid={emailRefusal ? invalidAddress : undefined}
        aria-describedby={emailRefusal ? "email-error" : undefined}
        onChange={(event) => {
          setAddress(event.target.value);
          setEmailRefusal(null);
          startLimit(0);
        }}
      />
    </div>
  );

  const emailNotice = emailRefusal && (
    <ErrorLine id="email-error">{EMAIL_NOTES[emailRefusal]}</ErrorLine>
  );

  // A wait under a minute stays as the server gave it, as the design draws it; a longer one goes down by the minute.
  const limitWait = limitSeconds < 60 ? limitSeconds : Math.ceil(limitLeft / 60) * 60;
  const limitNotice = limitLeft > 0 && (
    <ErrorLine>{`Too many requests. Try again in ${waitText(limitWait, " ")}.`}</ErrorLine>
  );

  const sendButton = (
    <button className="btn btn-air btn-lg btn-block m-sheen" type="submit" disabled={!interactive || busy !== null} aria-busy={busy === "send" || undefined}>Send sign-in code</button>
  );

  const facts = (
    <ul className="card stack login-facts" style={{ "--gap": "12px", padding: "18px 20px" }}>
      <li><CheckIcon />A journey written for you</li>
      <li><CheckIcon />AI feedback on your first take, free</li>
      <li><CheckIcon />Private recordings, only you can watch</li>
    </ul>
  );

  // A new sending domain's mail can land in Junk at first, so the line says where else to look.
  const sentLine = (
    <p className="muted">
      We sent a 6-digit code to <span className="strong">{email}</span>. It is valid for 10 minutes.
      <br /><span className="small">Not there? Look in Junk or Spam.</span>
    </p>
  );

  const codeField = (
    <div className="field">
      <p className="field-label" id="code-label">Sign-in code</p>
      {/* The boxes take any text and keep its digits, one per box: a one-character limit would cut a
          filled-in or pasted "481 902" down to its first digit. */}
      <div
        className={["otp login-code", busy === "verify" && "is-checking", refusal && shakes > 0 && "is-wrong", accepted && "is-done"].filter(Boolean).join(" ")}
        style={refusal && shakes > 0 ? { animationName: shakes % 2 ? "m-shake" : "m-shake-again" } : undefined}
        role="group"
        aria-labelledby="code-label"
      >
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => { boxes.current[index] = element; }}
            className={index === active ? "is-on" : undefined}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : undefined}
            aria-label={`Digit ${index + 1}`}
            readOnly={refusal === "expired"}
            value={digit}
            data-filled={digit ? "" : undefined}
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
  );

  const refusalNotice = refusal && (
    <ErrorLine>{REFUSAL_NOTES[refusal]}</ErrorLine>
  );

  const codeActions = refusal === "expired" ? (
    <button className="btn btn-air btn-lg btn-block" type="button" disabled={busy !== null} aria-busy={busy === "send" || undefined} onClick={() => void requestCode(email)}>Send a new code</button>
  ) : (
    <div className="stack" style={{ "--gap": "4px" }}>
      {/* A code checked on its own after the sixth digit shows here as well. */}
      <button className="btn btn-air btn-lg btn-block" type="submit" disabled={busy !== null} aria-busy={busy === "verify" || undefined}>Confirm and continue</button>
      <button
        className="btn btn-quiet btn-block"
        type="button"
        disabled={resendIn > 0 || busy !== null}
        aria-busy={busy === "send" || undefined}
        style={resendIn > 0 ? { color: "var(--ink-3)", cursor: "default" } : undefined}
        onClick={() => void requestCode(email)}
      >
        {/* The count rolls each second, as Today's countdown does; one span keeps the button's gap out of the line. */}
        {resendIn > 0 ? (
          <span>
            {`Resend in ${waitText(resendIn)}`.split(/(\d+)/).map((part, index) => (index % 2
              ? <span key={`${index}:${part}`} className="m-roll">{part}</span>
              : part))}
          </span>
        ) : "Resend code"}
      </button>
    </div>
  );

  const phone = (
    <div className="s30 phone only-phone">
      <header className="appbar">
        <Brand href="/" />
        {step === "code" && (
          <button className="btn btn-quiet btn-sm lg-back" type="button" onClick={backToEmail} style={{ marginRight: "-12px" }}>
            <ChevronLeftIcon className="is-s" />Use another email
          </button>
        )}
      </header>

      <main className="screen" style={{ paddingTop: "6px" }}>
        {/* The two steps swap in place, and the one that arrives rises in. */}
        {step === "email" && (
          <form key="email" className="login-step m-in" onSubmit={onSend}>
            <section className="slate is-studio stack m-lit" style={slateStyle} aria-labelledby="login-title">
              <h1 id="login-title" className="display" style={titleStyle}><RevealText text="Day 1 starts with an email." /></h1>
            </section>
            {emailField}
            {emailNotice}
            {limitNotice}
            {sendButton}
            {facts}
          </form>
        )}

        {step === "code" && (
          <form key="code" className="login-step m-in" onSubmit={onConfirm}>
            <section className="slate is-studio stack m-lit" style={slateStyle} aria-labelledby="code-title">
              <h1 id="code-title" className="display" style={titleStyle}><RevealText text="Check your inbox." /></h1>
            </section>
            {sentLine}
            {codeField}
            {refusalNotice}
            {codeActions}
          </form>
        )}
      </main>
    </div>
  );

  // The large screen: the black title tile on the left, as tall as the form on the right.
  const desk = (
    <div className="s30 only-desk">
      <div className="lg-page">
        <header className="a-top">
          <Brand href="/" />
          {step === "code" && (
            <button className="btn btn-quiet btn-sm lg-back" type="button" onClick={backToEmail}>
              <ChevronLeftIcon className="is-s" />Use another email
            </button>
          )}
        </header>

        <main className="a-main lg-main">
          {step === "email" && (
            <div key="email" className="a-cols lg-cols m-in">
              <section className="slate is-studio a-tile lg-hero m-lit" aria-labelledby="login-title">
                <h1 id="login-title" className="display a-tile-title lg-title"><RevealText text="Day 1 starts with an email." /></h1>
              </section>
              <form className="lg-form" onSubmit={onSend}>
                {emailField}
                {emailNotice}
                {limitNotice}
                {sendButton}
                {facts}
              </form>
            </div>
          )}

          {step === "code" && (
            <div key="code" className="a-cols lg-cols m-in">
              <section className="slate is-studio a-tile lg-hero m-lit" aria-labelledby="code-title">
                <h1 id="code-title" className="display a-tile-title lg-title"><RevealText text="Check your inbox." /></h1>
              </section>
              <form className="lg-form" onSubmit={onConfirm}>
                {sentLine}
                {codeField}
                {refusalNotice}
                {codeActions}
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );

  return byWidth(wide, phone, desk);
}
