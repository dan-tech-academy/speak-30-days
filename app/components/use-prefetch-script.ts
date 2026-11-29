"use client";

import { useEffect } from "react";

const requested = new Set<number>();

/**
 * Asks the server to write a day's script ahead of time so the day page opens instantly.
 * The server claims the day before generating, so a concurrent page load waits instead of paying twice.
 */
export function usePrefetchScript(dayNumber: number | null) {
  useEffect(() => {
    if (dayNumber === null || requested.has(dayNumber)) return;
    requested.add(dayNumber);
    void fetch(`/api/plan/days/${dayNumber}/script?prefetch=1`, { method: "POST", keepalive: true }).catch(() => {
      requested.delete(dayNumber);
    });
  }, [dayNumber]);
}
