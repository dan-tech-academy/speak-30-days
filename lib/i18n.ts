"use client";

import { useEffect, useState } from "react";

export type Locale = "vi" | "en";

export const messages = {
  vi: {
    home: "Trang chủ", dashboard: "Lộ trình", progress: "Tiến bộ", library: "Thư viện", pro: "Pro", signIn: "Đăng nhập",
    logOut: "Đăng xuất", brand: "Speak 30 Days", loading: "Đang tải…",
    aiUnavailable: "AI chưa được cấu hình. Vui lòng thử lại sau.",
    locked: "Chưa mở khóa", available: "Có thể luyện tập", completed: "Đã hoàn thành",
  },
  en: {
    home: "Home", dashboard: "Your plan", progress: "Progress", library: "Library", pro: "Pro", signIn: "Sign in",
    logOut: "Sign out", brand: "Speak 30 Days", loading: "Loading…",
    aiUnavailable: "AI is not configured yet. Please try again later.",
    locked: "Locked", available: "Ready to practise", completed: "Completed",
  },
} as const;

export function getLocale(): Locale {
  if (typeof document === "undefined") return "vi";
  return document.cookie.split(";").map((part) => part.trim()).includes("s30_locale=en") ? "en" : "vi";
}

export function useLocale(): Locale {
  const [locale, setLocale] = useState<Locale>("vi");
  useEffect(() => {
    const syncLocale = () => setLocale(getLocale());
    syncLocale();
    window.addEventListener("s30-locale", syncLocale);
    return () => window.removeEventListener("s30-locale", syncLocale);
  }, []);
  return locale;
}

export function text(locale: Locale, key: keyof typeof messages.vi): string {
  return messages[locale][key];
}
