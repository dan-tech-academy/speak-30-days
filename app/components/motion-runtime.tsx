"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { countUpFigures, glideToSection, prefersReducedMotion, revealOnScroll, toggleFold } from "./motion";

/** Whether a click inside a summary landed on a control of its own, which keeps its own behaviour. */
function onControlInside(target: Element, summary: Element): boolean {
  const control = target.closest("a, button, input, select, textarea, label");
  return control !== null && control !== summary && summary.contains(control);
}

/**
 * The motion that runs for every screen, mounted once in the root layout; it draws nothing.
 * - Folds ease their height instead of popping open.
 * - A link to a section of the same page glides there instead of jumping.
 * - On each page, the marketing blocks below the window rise in as they scroll into view, and the figures
 *   in view count up.
 * - iOS Safari shows the kit's press states (it applies :active only while a touch listener is present).
 * - A page the browser brings back from its back-forward cache (Back after the payment page, after signing
 *   out) returns exactly as it was left: a button still busy for the navigation that left it, and data from
 *   before. It loads again, so it shows things as they are.
 */
export function MotionRuntime() {
  const pathname = usePathname();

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
    // Capture, so a section link is handled before a router link would jump to it.
    function onLinkClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement) || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      if (glideToSection(link)) event.preventDefault();
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload();
    }
    document.addEventListener("touchstart", noop, { passive: true });
    document.addEventListener("click", onClick);
    document.addEventListener("click", onLinkClick, true);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("touchstart", noop);
      document.removeEventListener("click", onClick);
      document.removeEventListener("click", onLinkClick, true);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  useEffect(() => {
    const stopReveal = revealOnScroll();
    const stopCount = countUpFigures();
    return () => {
      stopReveal();
      stopCount();
    };
  }, [pathname]);

  return null;
}
