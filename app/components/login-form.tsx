"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useT } from "./app-providers";
import { ArrowLeftIcon, CheckIcon, ShieldIcon } from "./icons";

const RESEND_SECONDS = 30;

function safeNextPath(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  try {
    const url = new URL(value, window.location.origin);
    return url.origin === window.location.origin ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
}

export function LoginForm() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  const submittedCodeRef = useRef("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (sent) codeRef.current?.focus();
  }, [sent]);

  async function requestCode(address = email) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: address }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        setError(result.error === "rate_limited" ? "rate_limited" : result.error === "invalid_email" ? "invalid_email" : "request_error");
        if (result.error === "rate_limited") { setSent(true); setCooldown(RESEND_SECONDS); }
        return;
      }
      setSent(true);
      setCode("");
      submittedCodeRef.current = "";
      setCooldown(RESEND_SECONDS);
    } catch {
      setError("network");
    } finally {
      setBusy(false);
    }
  }

  async function verify(value: string) {
    if (busy || value.length !== 6 || submittedCodeRef.current === value) return;
    submittedCodeRef.current = value;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, code: value }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string; has_plan?: boolean };
      if (!response.ok) {
        if (response.status >= 500) {
          // Server trouble, not a wrong code: allow the same code to be submitted again.
          submittedCodeRef.current = "";
          setError("request_error");
        } else {
          setError(result.error === "code_expired" ? "code_expired" : "invalid_code");
        }
        setBusy(false);
        return;
      }
      const next = safeNextPath(new URLSearchParams(window.location.search).get("next"));
      const billingPath = next?.startsWith("/billing") || next?.startsWith("/pricing");
      const target = next && (result.has_plan || billingPath) ? next : result.has_plan ? "/dashboard" : "/onboarding";
      window.location.assign(target);
    } catch {
      submittedCodeRef.current = "";
      setError("network");
      setBusy(false);
    }
  }

  const errorText = {
    rate_limited: t("Mã vừa được gửi. Vui lòng đợi 30 giây trước khi yêu cầu mã mới.", "A code was just sent. Please wait 30 seconds before requesting another."),
    invalid_email: t("Email chưa đúng định dạng.", "That email address doesn't look right."),
    invalid_code: t("Mã không đúng. Kiểm tra lại 6 chữ số trong email.", "That code isn't right. Check the 6 digits in the email."),
    code_expired: t("Mã đã hết hạn hoặc nhập sai quá 5 lần. Hãy gửi mã mới.", "The code expired or had too many attempts. Request a new one."),
    network: t("Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.", "Couldn't reach the server. Check your connection and retry."),
    request_error: t("Không gửi được mã. Kiểm tra email và thử lại.", "Couldn't send a code. Check the email and try again."),
  }[error] ?? "";

  return (
    <main className="auth-wrap">
      <section className="auth-card card">
        {!sent ? (
          <form onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            // Read from the form so text typed before hydration still counts.
            const value = String(new FormData(event.currentTarget).get("email") ?? "").trim();
            setEmail(value);
            void requestCode(value);
          }}>
            <span className="eyebrow">{t("Chào mừng bạn", "Welcome")}</span>
            <h1>{t("Bắt đầu 30 ngày luyện nói", "Start your 30 days of speaking")}</h1>
            <p className="muted">{t("Nhập email để nhận mã đăng nhập. Không cần mật khẩu, không cần thẻ thanh toán.", "Enter your email to get a sign-in code. No password, no card needed.")}</p>
            {errorText && <p className="error" role="alert">{errorText}</p>}
            <label className="label" htmlFor="email">{t("Địa chỉ email", "Email address")}</label>
            <input className="input" id="email" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={email} placeholder="you@example.com" />
            <button className="button button-primary button-lg button-block auth-submit" disabled={busy}>
              {busy ? <span className="spinner" /> : null}{t("Gửi mã đăng nhập", "Send sign-in code")}
            </button>
            <ul className="auth-points">
              <li><CheckIcon size={16} />{t("Lộ trình 30 ngày viết riêng cho bạn", "A 30-day plan written for you")}</li>
              <li><CheckIcon size={16} />{t("Nhận xét AI cho bản ghi đầu tiên — miễn phí", "AI feedback on your first take — free")}</li>
              <li><ShieldIcon size={16} />{t("Bản ghi riêng tư, chỉ bạn xem được", "Recordings stay private to you")}</li>
            </ul>
          </form>
        ) : (
          <form onSubmit={(event: FormEvent) => { event.preventDefault(); void verify(code); }}>
            <button type="button" className="back-link auth-back" onClick={() => { setSent(false); setCode(""); setError(""); }}>
              <ArrowLeftIcon size={16} />{t("Dùng email khác", "Use another email")}
            </button>
            <h1>{t("Kiểm tra email của bạn", "Check your inbox")}</h1>
            <p className="muted">{t(`Mã 6 số đã được gửi tới ${email}. Mã có hiệu lực 10 phút — nếu không thấy, hãy xem mục Spam/Quảng cáo.`, `We sent a 6-digit code to ${email}. It's valid for 10 minutes — check Spam or Promotions if you don't see it.`)}</p>
            {errorText && <p className="error" role="alert">{errorText}</p>}
            <label className="label" htmlFor="code">{t("Mã gồm 6 chữ số", "6-digit code")}</label>
            <input
              ref={codeRef}
              className="input code-input"
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(event) => {
                const value = event.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(value);
                if (value.length === 6) void verify(value);
              }}
            />
            <button className="button button-primary button-lg button-block auth-submit" disabled={busy || code.length !== 6}>
              {busy ? <span className="spinner" /> : null}{t("Xác nhận và tiếp tục", "Verify and continue")}
            </button>
            <button type="button" className="button button-quiet button-block" disabled={busy || cooldown > 0} onClick={() => void requestCode()}>
              {cooldown > 0 ? t(`Gửi lại mã sau ${cooldown} giây`, `Resend code in ${cooldown}s`) : t("Gửi lại mã", "Resend code")}
            </button>
          </form>
        )}
        <Link className="auth-home" href="/">{t("← Về trang chủ", "← Back to home")}</Link>
      </section>
    </main>
  );
}
