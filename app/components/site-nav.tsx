"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { text, useLocale } from "@/lib/i18n";

export function SiteNav() {
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocale();
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  useEffect(() => {
    fetch("/api/me").then(async (response) => {
      setSignedIn(response.ok);
      if (response.ok) {
        const { user } = await response.json() as { user: { ui_locale: string } };
        const hasLocaleCookie = document.cookie.split(";").some((part) => part.trim().startsWith("s30_locale="));
        if (!hasLocaleCookie && (user.ui_locale === "vi" || user.ui_locale === "en")) {
          document.cookie = `s30_locale=${user.ui_locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
          window.dispatchEvent(new CustomEvent("s30-locale"));
        }
      }
    }).catch(() => setSignedIn(false));
  }, [pathname]);

  async function switchLocale() {
    const next = locale === "vi" ? "en" : "vi";
    document.cookie = `s30_locale=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
    window.dispatchEvent(new CustomEvent("s30-locale"));
    if (signedIn) await fetch("/api/preferences", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ui_locale: next }),
    });
  }

  async function signOut() {
    setSignedIn(false);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <header className="topbar">
      <Link href="/" className="brand" aria-label={text(locale, "brand")}>
        <span className="brand-mark">S</span><span>{text(locale, "brand")}</span>
      </Link>
      <div className="nav-actions">
        <nav className="nav-links">
          {signedIn && <Link href="/dashboard" aria-current={pathname === "/dashboard" ? "page" : undefined}>{text(locale, "dashboard")}</Link>}
          {signedIn && <Link href="/progress" aria-current={pathname === "/progress" ? "page" : undefined}>{text(locale, "progress")}</Link>}
          {signedIn && <Link href="/library">{text(locale, "library")}</Link>}
          <Link href={signedIn ? "/billing" : "/pricing"} aria-current={pathname === "/billing" || pathname === "/pricing" ? "page" : undefined}>{text(locale, "pro")}</Link>
        </nav>
        <button className="button button-quiet" onClick={switchLocale} aria-label={locale === "vi" ? "Chuyển ngôn ngữ" : "Switch language"}>{locale === "vi" ? "EN" : "VI"}</button>
        {signedIn
          ? <button className="button button-quiet" onClick={signOut}>{text(locale, "logOut")}</button>
          : <Link className="button button-secondary" href="/login">{text(locale, "signIn")}</Link>}
      </div>
    </header>
  );
}
