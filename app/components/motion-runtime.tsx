"use client";

import { useEffect } from "react";
import { prefersReducedMotion, toggleFold } from "./motion";

/** Whether a click inside a summary landed on a control of its own, which keeps its own behaviour. */
function onControlInside(target: Element, summary: Element): boolean {
  const control = target.closest("a, button, input, select, textarea, label");
  return control !== null && control !== summary && summary.contains(control);
}

/**
 * The motion that runs for every screen, mounted once in the root layout; it draws nothing. Folds ease
 * their height instead of popping open, and iOS Safari shows the kit's press states (it applies :active
 * only while a touch listener is present). A page the browser brings back from its back-forward cache
 * (Back after the payment page, after signing out) returns exactly as it was left: a button still busy
 * for the navigation that left it, and data from before. It loads again, so it shows things as they are.
 */
export function MotionRuntime() {
  useEffect(() => {
    const noop = () => undefined;
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || !(event.target instanceof Element)) return;
      const summary = event.target.closest("summary");
      const fold = summary?.parentElement;
      if (!summary || !(fold instanceof HTMLDetailsElement) || !fold.classList.contains("fold")) return;
      if (fold.querySelector(":scope > summary") !== summary || onControlInside(event.target, summary)) return;
      if (prefersReducedMotion()) return;
      event.preventDefault();
      toggleFold(fold);
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload();
    }
    document.addEventListener("touchstart", noop, { passive: true });
    document.addEventListener("click", onClick);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("touchstart", noop);
      document.removeEventListener("click", onClick);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);
  return null;
}
