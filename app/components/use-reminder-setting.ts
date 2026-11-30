"use client";

import { useRef, useState } from "react";

/**
 * The daily email reminder, as the switches on Me and Done change it: the switch flips at once and
 * flips back when the setting does not save. One save runs at a time, so the server always ends with
 * the switch's last position; the design draws no saving or failure state.
 */
export function useReminderSetting(initialOn: boolean): [on: boolean, toggle: () => Promise<void>] {
  const [on, setOn] = useState(initialOn);
  const saving = useRef(false);

  async function toggle() {
    if (saving.current) return;
    saving.current = true;
    const next = !on;
    setOn(next);
    try {
      const response = await fetch("/api/preferences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reminder_enabled: next }),
      });
      if (!response.ok) throw new Error(`POST /api/preferences answered ${response.status}`);
    } catch (error) {
      console.error("Saving the reminder failed", error);
      setOn(!next);
    } finally {
      saving.current = false;
    }
  }

  return [on, toggle];
}
