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
