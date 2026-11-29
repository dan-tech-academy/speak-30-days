import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import "./globals.css";
import { AppProviders } from "./components/app-providers";
import { ConfirmProvider } from "./components/confirm-dialog";
import { SiteNav } from "./components/site-nav";
import { isPro } from "@/lib/entitlements";
import { LOCALE_COOKIE, resolveLocale, type Locale } from "@/lib/locale";
import { getCurrentUser } from "@/lib/server";

async function requestLocale(): Promise<Locale> {
  const [jar, headerList, user] = await Promise.all([cookies(), headers(), getCurrentUser()]);
  return resolveLocale({
    cookie: jar.get(LOCALE_COOKIE)?.value,
    userLocale: user?.ui_locale,
    acceptLanguage: headerList.get("accept-language"),
  });
}

export async function generateMetadata(): Promise<Metadata> {
  const vi = (await requestLocale()) === "vi";
  const title = vi ? "Speak 30 Days — Tự tin nói trước camera trong 30 ngày" : "Speak 30 Days — Confident on camera in 30 days";
  const description = vi
    ? "Mỗi ngày 90 giây với kịch bản viết riêng cho bạn, teleprompter theo giọng nói và nhận xét AI về tốc độ, từ đệm, ngắt quãng."
    : "90 seconds a day with a script written for you, a voice-following teleprompter and AI feedback on pace, fillers and pauses.";
  return {
    title,
    description,
    applicationName: "Speak 30 Days",
    openGraph: { title, description, type: "website", siteName: "Speak 30 Days", locale: vi ? "vi_VN" : "en_US" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f7f2" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1712" },
  ],
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [locale, user] = await Promise.all([requestLocale(), getCurrentUser()]);
  const session = user
    ? { signedIn: true, email: user.email, isPro: isPro(user) }
    : { signedIn: false, email: null, isPro: false };
  return (
    <html lang={locale}>
      <body className="page-shell">
        <AppProviders initialLocale={locale} session={session}>
          <ConfirmProvider>
            <SiteNav />
            {children}
          </ConfirmProvider>
        </AppProviders>
      </body>
    </html>
  );
}
