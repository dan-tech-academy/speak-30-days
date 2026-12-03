import { normalizeScript } from "@/lib/script-rules";
import type { ScriptCard } from "./session-prep-state";

/** A script being edited, kept on this device until it is saved, with the script it started from. */
export type KeptDraft = { draft: string; base: string | null };

/** Where a day's draft is kept: one per journey and day. */
export function draftKey(journeyId: string, dayNumber: number): string {
  return `s30_prep_draft:${journeyId}:${dayNumber}`;
}

/** The device's storage, or null where it cannot be used (a private window, blocked storage, the server). */
export function deviceStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The draft kept for a day, or null when there is none or it cannot be read. */
export function readDraft(storage: Storage | null, key: string): KeptDraft | null {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<KeptDraft> | null;
    if (!value || typeof value.draft !== "string" || !(value.base === null || typeof value.base === "string")) return null;
    return { draft: value.draft, base: value.base };
  } catch {
    return null;
  }
}

/** Keeps a day's draft; without storage the screen works the same and the draft lasts for this visit. */
export function keepDraft(storage: Storage | null, key: string, kept: KeptDraft): void {
  try {
    storage?.setItem(key, JSON.stringify(kept));
  } catch {
    /* storage full or blocked */
  }
}

export function clearDraft(storage: Storage | null, key: string): void {
  try {
    storage?.removeItem(key);
  } catch {
    /* storage blocked */
  }
}

/**
 * Whether a draft holds something of the person's own: some text, other than the script it is compared with,
 * as a save would store it. An editor opened and left as it was holds nothing to keep or to warn about.
 */
export function draftHasChanges(draft: string, script: string | null): boolean {
  const text = normalizeScript(draft);
  return text !== "" && text !== normalizeScript(script ?? "");
}

/**
 * The card Prep opens on with a kept draft: the editor with the draft when the script is still the one it
 * started from, or the board's "changed" notice when the script changed since, so the draft can be saved over
 * it. A draft with no changes of its own, or equal to the script now, has nothing to keep: opened again, an
 * untouched copy of an older script would offer to save that script over the newer one.
 */
export function openingCard(script: string | null, kept: KeptDraft | null): ScriptCard {
  if (!kept || !draftHasChanges(kept.draft, kept.base) || !draftHasChanges(kept.draft, script)) return { view: "reading" };
  return { view: "editing", draft: kept.draft, base: script, changed: kept.base !== script };
}
