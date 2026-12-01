"use client";

import { ViewTransition, type ReactNode } from "react";

/**
 * Pages cross-fade. Navigations and refreshes render inside a transition, so React runs a view transition
 * whenever one changes the page: a new page fades in over the old one, and a refreshed page fades only
 * what changed. The motion layer sets the timing (".m-page" in app/styles/motion.css).
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition default="none" update="m-page">
      {children}
    </ViewTransition>
  );
}
