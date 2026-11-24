"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getLocale, type Locale } from "@/lib/i18n";

export function LoginForm() {
  const router = useRouter();
  const [locale, setLocale] = useState<Locale>("vi");
  useEffect(() => { setLocale(getLocale()); }, []);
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
      setError(result.error === "rate_limited" ? (vi ? "Vui lòng đợi 30 giây trước khi yêu cầu mã mới." : "Please wait 30 seconds before requesting another code.") : (vi ? "Không thể gửi mã. Hãy kiểm tra email và thử lại." : "Couldn't send a code. Check the email and try again."));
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
    if (!response.ok) { setError(vi ? "Mã không đúng hoặc đã hết hạn." : "That code is invalid or expired."); return; }
    const plan = await fetch("/api/plan");
    const details = await plan.json() as { plan: unknown };
    router.push(details.plan ? "/dashboard" : "/onboarding");
  }

  return (
    <main className="auth-wrap">
      <section className="auth-card card">
        <span className="eyebrow">{vi ? "CHÀO MỪNG BẠN" : "WELCOME"}</span>
        <h1>{sent ? (vi ? "Kiểm tra email của bạn" : "Check your inbox") : (vi ? "Bắt đầu hành trình nói" : "Start your speaking journey")}</h1>
        <p className="muted" style={{ lineHeight: 1.65, marginBottom: 26 }}>
          {sent ? (vi ? `Chúng tôi đã gửi mã 6 số tới ${email}.` : `We sent a 6-digit code to ${email}.`) : (vi ? "Đăng nhập an toàn bằng mã dùng một lần qua email." : "Sign in securely with a one-time email code.")}
        </p>
        {error && <p className="error">{error}</p>}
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
