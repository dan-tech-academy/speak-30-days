"use client";

import { createContext, useContext, type ReactNode } from "react";

export type SessionInfo = {
  signedIn: boolean;
  email: string | null;
  isPro: boolean;
};

const SIGNED_OUT: SessionInfo = { signedIn: false, email: null, isPro: false };
const SessionContext = createContext<SessionInfo>(SIGNED_OUT);

export function AppProviders({ session, children }: { session: SessionInfo; children: ReactNode }) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionInfo {
  return useContext(SessionContext);
}

/*
 * The app is English only. The three exports below keep screens that still carry bilingual
 * `t("vi", "en")` copy compiling and make them answer in English. Delete them together with
 * their last caller; new code writes English copy directly.
 */

/** @deprecated The app is English only. Kept as a union so old `locale === "vi"` checks still type-check. */
export type LegacyLocale = "vi" | "en";

/** @deprecated The app is English only; this always returns "en". */
export function useLocale(): LegacyLocale {
  return "en";
}

const english = (_vi: string, en: string): string => en;

/** @deprecated The app is English only; the returned picker always returns its English argument. */
export function useT(): (vi: string, en: string) => string {
  return english;
}
