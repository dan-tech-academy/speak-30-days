"use client";

import { useEffect, useRef, useState } from "react";
import { previewUrl } from "@/lib/take-preview";

/** The middle fifth of the screen: on a touch screen, a take's preview plays while its frame crosses it. */
const MIDDLE_OF_SCREEN = "-40% 0px -40% 0px";

/**
 * A video take's preview (lib/take-preview.ts) filling its camera frame, in place of the camera figure. It shows
 * the GIF's first frame and plays the GIF only when asked, as video thumbnails do (owner, 2026-12-02): while the
 * pointer is over the take or it has the keyboard's focus, or on a touch screen, which has no pointer to hover
 * with, while the take crosses the middle of the screen. With reduced motion it stays still (app.css). `fit`
 * covers the frame, or shows the whole picture the way the take's own player does on Day detail.
 */
export function TakePreview({ takeId, fit = "cover" }: { takeId: string; fit?: "cover" | "contain" }) {
  const stillRef = useRef<HTMLImageElement>(null);
  const [crossing, setCrossing] = useState(false);
  useEffect(() => {
    const still = stillRef.current;
    // A pointer plays the preview by hovering (app.css); only a touch screen needs to follow the scroll.
    if (!still || window.matchMedia("(hover: hover)").matches || typeof IntersectionObserver !== "function") return undefined;
    const observer = new IntersectionObserver(([entry]) => setCrossing(entry.isIntersecting), { rootMargin: MIDDLE_OF_SCREEN });
    observer.observe(still);
    return () => observer.disconnect();
  }, []);
  const fitClass = fit === "contain" ? "cam-gif is-contain" : "cam-gif";
  return (
    <>
      <img ref={stillRef} className={fitClass} src={previewUrl(takeId, true)} alt="" loading="lazy" decoding="async" />
      {/* Hidden until it plays, so it loads the first time it is asked for. */}
      <img className={`${fitClass} is-moving${crossing ? " is-playing" : ""}`} src={previewUrl(takeId)} alt="" loading="lazy" decoding="async" />
    </>
  );
}
