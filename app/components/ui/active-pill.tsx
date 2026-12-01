"use client";

import { useLayoutEffect, useRef } from "react";

type Rect = { left: number; top: number; width: number; height: number };

/** Where each nav's pill last stood, by the nav's name; written only in the browser. */
const lastRects = new Map<string, Rect>();

function place(pill: HTMLElement, rect: Rect) {
  pill.style.left = `${rect.left}px`;
  pill.style.top = `${rect.top}px`;
  pill.style.width = `${rect.width}px`;
  pill.style.height = `${rect.height}px`;
}

/**
 * The highlight of the current tab, drawn as one pill under the tabs of a nav (its parent). Every page
 * draws its nav anew, so the pill starts where the last page's pill stood and slides to the current tab;
 * on the first page it simply sits there. The nav's own highlight on the tab stays until the pill is placed.
 */
export function ActivePill({ name, activeSelector = ":scope > .is-active", watch }: {
  name: string;
  /** How the nav marks its current item; tabs use "is-active", the journey pills "is-on". */
  activeSelector?: string;
  /** What changes when another item becomes current without the nav being drawn anew, such as a journey id. */
  watch?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const pill = ref.current;
    const nav = pill?.parentElement;
    if (!pill || !nav) return undefined;
    const measure = (): Rect | null => {
      const active = nav.querySelector<HTMLElement>(activeSelector);
      if (!active || active.offsetWidth === 0) return null;
      return { left: active.offsetLeft, top: active.offsetTop, width: active.offsetWidth, height: active.offsetHeight };
    };
    const settle = () => {
      const rect = measure();
      if (!rect) {
        delete pill.dataset.on;
        return;
      }
      place(pill, rect);
      pill.dataset.on = "";
      lastRects.set(name, rect);
    };

    const from = lastRects.get(name);
    const to = measure();
    let frame = 0;
    // The tab gives a small bounce when the highlight comes to it from another tab.
    const arrived = from && to && (from.left !== to.left || from.top !== to.top) ? nav.querySelector<HTMLElement>(activeSelector) : null;
    if (arrived) {
      arrived.dataset.arrived = "";
      window.setTimeout(() => delete arrived.dataset.arrived, 700);
    }
    if (from && to) {
      // Drawn where it was, then moved a frame later so the move is seen.
      pill.style.transition = "none";
      place(pill, from);
      pill.dataset.on = "";
      void pill.offsetWidth;
      pill.style.transition = "";
      frame = requestAnimationFrame(settle);
    } else {
      pill.style.transition = "none";
      settle();
      void pill.offsetWidth;
      pill.style.transition = "";
    }

    // A resized window moves the tabs; the pill follows at once.
    const onResize = () => {
      pill.style.transition = "none";
      settle();
      void pill.offsetWidth;
      pill.style.transition = "";
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, [name, activeSelector, watch]);

  return <span ref={ref} className="m-pill" aria-hidden="true"></span>;
}
