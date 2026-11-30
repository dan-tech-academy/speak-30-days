"use client";

import { useEffect } from "react";

const requested = new Set<string>();

/**
 * Once a day has a take, asks the server to write the next day's script ahead, so that day's Prep
 * opens with its script. The server claims the day before writing, so a second request never pays
 * twice; a failed request may be tried again on the next visit.
 */
export function usePrefetchNextScript(journeyId: string, nextDayNumber: number | null) {
  useEffect(() => {
    if (nextDayNumber === null) return;
    const key = `${journeyId}:${nextDayNumber}`;
    if (requested.has(key)) return;
    requested.add(key);
    void fetch(`/api/journeys/${journeyId}/days/${nextDayNumber}/script?prefetch=1`, { method: "POST", keepalive: true })
      .then(async (response) => {
        if (!response.ok) requested.delete(key);
        // The script itself is not needed here; an unread body would keep the request open.
        await response.body?.cancel();
      })
      .catch(() => { requested.delete(key); });
  }, [journeyId, nextDayNumber]);
}
