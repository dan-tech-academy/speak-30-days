"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useSession, useSetLocale, useT } from "./app-providers";
import { CalendarIcon, ChartIcon, LibraryIcon, SparkleIcon, UserIcon } from "./icons";

const IMMERSIVE_PREFIXES = ["/record", "/onboarding", "/login"];

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard" || pathname.startsWith("/day/");
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteNav() {
  const pathname = usePathname() ?? "/";
  const locale = useLocale();
  const setLocale = useSetLocale();
  const session = useSession();
  const t = useT();
  const tabs = [
    { href: "/dashboard", label: t("Hôm nay", "Today"), icon: <CalendarIcon /> },
    { href: "/progress", label: t("Tiến bộ", "Progress"), icon: <ChartIcon /> },
    { href: "/library", label: t("Thư viện", "Library"), icon: <LibraryIcon /> },
    { href: "/account", label: t("Tài khoản", "Account"), icon: <UserIcon /> },
  ];
  const showTabBar = session.signedIn && !IMMERSIVE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const languageToggle = (
    <button
      type="button"
      className="nav-lang"
      onClick={() => setLocale(locale === "vi" ? "en" : "vi")}
      aria-label={t("Chuyển sang tiếng Anh", "Switch to Vietnamese")}
    >
      {locale === "vi" ? "EN" : "VI"}
    </button>
  );

  return (
    <>
      <header className="topbar">
        <Link href={session.signedIn ? "/dashboard" : "/"} className="brand" aria-label="Speak 30 Days">
          <span className="brand-mark" aria-hidden="true">30</span>
          <span className="brand-name">Speak 30 Days</span>
        </Link>
        {session.signedIn ? (
          <nav className="nav-links" aria-label={t("Điều hướng chính", "Main navigation")}>
            {tabs.slice(0, 3).map((tab) => (
              <Link key={tab.href} href={tab.href} aria-current={isActive(pathname, tab.href) ? "page" : undefined}>
                {tab.label}
              </Link>
            ))}
          </nav>
        ) : (
          <nav className="nav-links" aria-label={t("Điều hướng chính", "Main navigation")}>
            <Link href="/#how-it-works">{t("Cách hoạt động", "How it works")}</Link>
            <Link href="/pricing" aria-current={pathname === "/pricing" ? "page" : undefined}>{t("Bảng giá", "Pricing")}</Link>
          </nav>
        )}
        <div className="nav-actions">
          {languageToggle}
          {session.signedIn ? (
            <>
              {session.isPro
                ? <Link className="nav-pro is-pro" href="/billing"><SparkleIcon size={15} />Pro</Link>
                : <Link className="nav-pro" href="/pricing"><SparkleIcon size={15} />{t("Nâng cấp", "Upgrade")}</Link>}
              <Link
                className="nav-account"
                href="/account"
                aria-label={t("Tài khoản", "Account")}
                aria-current={pathname === "/account" ? "page" : undefined}
              >
                <UserIcon size={19} />
              </Link>
            </>
          ) : (
            <>
              <Link className="button button-quiet nav-signin" href="/login">{t("Đăng nhập", "Sign in")}</Link>
              <Link className="button button-primary button-sm nav-start" href="/login">{t("Bắt đầu miễn phí", "Start free")}</Link>
            </>
          )}
        </div>
      </header>
      {showTabBar && (
        <nav className="tabbar" aria-label={t("Điều hướng nhanh", "Quick navigation")}>
          {tabs.map((tab) => (
            <Link key={tab.href} href={tab.href} aria-current={isActive(pathname, tab.href) ? "page" : undefined}>
              {tab.icon}
              <span>{tab.label}</span>
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
