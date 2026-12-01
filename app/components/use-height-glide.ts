"use client";

import { useCallback, useLayoutEffect, useRef } from "react";
import { glideHeight } from "./motion";

/**
 * Lets the elements given the returned ref ease to the height their new content gives them whenever
 * `content` changes, instead of jumping. A ResizeObserver keeps each one's last height, so a glide starts
 * from what was on screen even after a resize; a copy hidden in the other layout has no height and stays still.
 */
export function useHeightGlide(content: unknown): (element: HTMLElement | null) => (() => void) | undefined {
  const heights = useRef(new Map<HTMLElement, number>());

  const watch = useCallback((element: HTMLElement | null) => {
    if (!element || typeof ResizeObserver === "undefined") return undefined;
    const known = heights.current;
    known.set(element, element.offsetHeight);
    const observer = new ResizeObserver(() => known.set(element, element.offsetHeight));
    observer.observe(element);
    return () => {
      observer.disconnect();
      known.delete(element);
    };
  }, []);

  // Runs after the new content is in the page and before the observer has seen it: the heights it keeps
  // are still the ones on screen.
  useLayoutEffect(() => {
    for (const [element, height] of heights.current) glideHeight(element, height);
  }, [content]);

  return watch;
}
