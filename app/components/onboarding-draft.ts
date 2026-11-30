"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EMPTY_DRAFT, parseDraft, type JourneyDraft } from "@/lib/onboarding-flow";

const STORAGE_KEY = "s30.journey-draft";

// The tab's copy of the draft. Session storage keeps it across a reload; this copy keeps the steps
// working when storage is unavailable (private modes that refuse writes).
let memoryDraft: JourneyDraft = EMPTY_DRAFT;

function readDraft(): JourneyDraft {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored !== null) memoryDraft = parseDraft(JSON.parse(stored));
  } catch {
    // Unreadable or malformed storage: keep the copy held in memory.
  }
  return memoryDraft;
}

function writeDraft(draft: JourneyDraft | null) {
  memoryDraft = draft ?? EMPTY_DRAFT;
  try {
    if (draft) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage refused the write; the copy in memory still carries the draft between steps.
  }
}

/** Forgets the draft, for instance when another account signs in on this tab. */
export function clearJourneyDraft() {
  writeDraft(null);
}

/**
 * The choices made so far in journey setup, shared by its steps. The server renders each step
 * without them; they are read once the screen is in the browser. `update` writes at once, so a
 * link that navigates right after it carries the new draft to the next step.
 */
export function useJourneyDraft() {
  const [draft, setDraft] = useState<JourneyDraft>(EMPTY_DRAFT);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef<JourneyDraft>(EMPTY_DRAFT);

  useEffect(() => {
    const stored = readDraft();
    latest.current = stored;
    setDraft(stored);
    setLoaded(true);
  }, []);

  const update = useCallback((patch: Partial<JourneyDraft>): JourneyDraft => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    writeDraft(next);
    setDraft(next);
    return next;
  }, []);

  const clear = useCallback(() => {
    latest.current = EMPTY_DRAFT;
    writeDraft(null);
    setDraft(EMPTY_DRAFT);
  }, []);

  return { draft, loaded, update, clear, latest };
}
