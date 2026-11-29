"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { LOCALE_COOKIE, type Locale } from "@/lib/locale";

export type SessionInfo = {
  signedIn: boolean;
  email: string | null;
  isPro: boolean;
};

type AppContextValue = {
  locale: Locale;
  setLocale: (next: Locale) => void;
  session: SessionInfo;
};

const AppContext = createContext<AppContextValue | null>(null);
const SIGNED_OUT: SessionInfo = { signedIn: false, email: null, isPro: false };

export function AppProviders({
  initialLocale,
  session,
  children,
}: {
  initialLocale: Locale;
  session: SessionInfo;
  children: ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    document.cookie = `${LOCALE_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
    if (session.signedIn) {
      void fetch("/api/preferences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ui_locale: next }),
      }).catch(() => undefined);
    }
  }, [session.signedIn]);

  const value = useMemo(() => ({ locale, setLocale, session }), [locale, setLocale, session]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(AppContext)?.locale ?? "vi";
}

export function useSetLocale(): (next: Locale) => void {
  return useContext(AppContext)?.setLocale ?? (() => undefined);
}

export function useSession(): SessionInfo {
  return useContext(AppContext)?.session ?? SIGNED_OUT;
}

/** Returns a picker for inline bilingual copy: `t("Xin chào", "Hello")`. */
export function useT() {
  const locale = useLocale();
  return useCallback((vi: string, en: string) => (locale === "vi" ? vi : en), [locale]);
}
