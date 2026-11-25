"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLocale } from "@/lib/i18n";

function localizedError(error: string, vi: boolean) {
  if (error === "rate_limited") return vi ? "Vui lòng đợi 30 giây trước khi yêu cầu mã mới." : "Please wait 30 seconds before requesting another code.";
  if (error === "invalid_code") return vi ? "Mã không đúng hoặc đã hết hạn." : "That code is invalid or expired.";
  return vi ? "Không thể gửi mã. Hãy kiểm tra email và thử lại." : "Couldn't send a code. Check the email and try again.";
}

function sameOriginPath(value: string | null): string | null {
  if (!value || !value.startsWith("/")) return null;
  try {
    const url = new URL(value, window.location.origin);
    return url.origin === window.location.origin ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
}

export function LoginForm() {
  const router = useRouter();
  const locale = useLocale();
  const vi = locale === "vi";
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submitEmail(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    const response = await fetch("/api/auth/request", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }),
    });
    const result = await response.json() as { error?: string };
    setBusy(false);
    if (!response.ok) {
      setError(result.error === "rate_limited" ? "rate_limited" : "request_error");
      return;
    }
    setSent(true);
  }
  async function submitCode(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    const response = await fetch("/api/auth/verify", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, code }),
    });
    const result = await response.json() as { error?: string };
    setBusy(false);
    if (!response.ok) { setError("invalid_code"); return; }
    const requestedNext = new URLSearchParams(window.location.search).get("next");
    const safeNext = sameOriginPath(requestedNext);
    const plan = await fetch("/api/plan");
    const details = await plan.json() as { plan: unknown };
    const safeWithoutPlan = safeNext?.startsWith("/billing") || safeNext?.startsWith("/pricing");
    router.push(safeNext && (details.plan || safeWithoutPlan) ? safeNext : details.plan ? "/dashboard" : "/onboarding");
  }

  return (
    <main className="auth-wrap">
      <section className="auth-card card">
        <span className="eyebrow">{vi ? "CHÀO MỪNG BẠN" : "WELCOME"}</span>
        <h1>{sent ? (vi ? "Kiểm tra email của bạn" : "Check your inbox") : (vi ? "Bắt đầu hành trình nói" : "Start your speaking journey")}</h1>
        <p className="muted" style={{ lineHeight: 1.65, marginBottom: 26 }}>
          {sent ? (vi ? `Chúng tôi đã gửi mã 6 số tới ${email}.` : `We sent a 6-digit code to ${email}.`) : (vi ? "Đăng nhập an toàn bằng mã dùng một lần qua email." : "Sign in securely with a one-time email code.")}
        </p>
        {error && <p className="error">{localizedError(error, vi)}</p>}
        {!sent ? (
          <form onSubmit={submitEmail}>
            <label className="label" htmlFor="email">{vi ? "Địa chỉ email" : "Email address"}</label>
            <input className="input" id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
            <button className="button button-primary" style={{ width: "100%", marginTop: 16 }} disabled={busy}>{busy ? "…" : vi ? "Gửi mã đăng nhập" : "Send sign-in code"}</button>
          </form>
        ) : (
          <form onSubmit={submitCode}>
            <label className="label" htmlFor="code">{vi ? "Mã gồm 6 chữ số" : "6-digit code"}</label>
            <input className="input" id="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} />
            <button className="button button-primary" style={{ width: "100%", marginTop: 16 }} disabled={busy}>{busy ? "…" : vi ? "Xác nhận" : "Verify and continue"}</button>
            <button type="button" className="button button-quiet" style={{ width: "100%", marginTop: 8 }} onClick={() => { setSent(false); setCode(""); }}>{vi ? "Dùng email khác" : "Use another email"}</button>
          </form>
        )}
        <Link className="muted" href="/" style={{ display: "block", marginTop: 24, fontSize: 13 }}>{vi ? "← Quay về trang chủ" : "← Back to home"}</Link>
      </section>
    </main>
  );
}
