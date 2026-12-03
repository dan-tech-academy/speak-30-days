import { normalizeScript } from "@/lib/script-rules";
import type { ScriptCard } from "./session-prep-state";

/** A script being edited, kept on this device until it is saved, with the script it started from. */
export type KeptDraft = { draft: string; base: string | null };

/** A proposal from the coach, kept on this device until it is applied or discarded, with the saved script it changes. */
export type KeptProposal = { proposal: string; request: string; base: string };

/** What a day keeps on this device: the draft or the proposal left open, whichever the card shows. */
export type Kept = KeptDraft | KeptProposal;

const KEPT_PREFIX = "s30_prep_draft:";

/** Where a day's draft or proposal is kept: one per journey and day. */
export function draftKey(journeyId: string, dayNumber: number): string {
  return `${KEPT_PREFIX}${journeyId}:${dayNumber}`;
}

/** The device's storage, or null where it cannot be used (a private window, blocked storage, the server). */
export function deviceStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The draft or proposal kept for a day, or null when there is none or it cannot be read. */
export function readKept(storage: Storage | null, key: string): Kept | null {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (!value || typeof value !== "object") return null;
    const { draft, proposal, request, base } = value;
    if (typeof draft === "string" && (base === null || typeof base === "string")) return { draft, base };
    if (typeof proposal === "string" && typeof request === "string" && typeof base === "string") return { proposal, request, base };
    return null;
  } catch {
    return null;
  }
}

/** Keeps a day's draft or proposal; without storage the screen works the same and it lasts for this visit. */
export function keepOnDevice(storage: Storage | null, key: string, kept: Kept): void {
  try {
    storage?.setItem(key, JSON.stringify(kept));
  } catch {
    /* storage full or blocked */
  }
}

export function clearKept(storage: Storage | null, key: string): void {
  try {
    storage?.removeItem(key);
  } catch {
    /* storage blocked */
  }
}

/**
 * Clears every draft and proposal kept on this device, for every journey and day. Signing out leaves no script
 * behind on a shared device.
 */
export function clearAllKept(storage: Storage | null): void {
  try {
    if (!storage) return;
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith(KEPT_PREFIX)) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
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
 * What the card on screen keeps on this device: a draft while it holds changes of its own, a proposal until
 * it is applied or discarded, along with the saved script it changes. Anything else keeps nothing.
 */
export function keptOf(card: ScriptCard, script: string | null): Kept | null {
  if (card.view === "editing") return draftHasChanges(card.draft, card.base) ? { draft: card.draft, base: card.base } : null;
  if (card.view === "proposal" && script !== null) return { proposal: card.proposal, request: card.request, base: script };
  return null;
}

/**
 * The card Prep opens on with what was kept:
 * - a draft opens the editor, with the board's "changed" notice when the script changed since, so the draft can
 *   be saved over it. A draft with no changes of its own, or equal to the script now, has nothing to keep:
 *   opened again, an untouched copy of an older script would offer to save that script over the newer one.
 * - a proposal opens again while the saved script is still the one it changes. Once the script changed, Apply
 *   would put a revision of an older script over the newer one, so the proposal is dropped.
 */
export function openingCard(script: string | null, kept: Kept | null): ScriptCard {
  if (!kept) return { view: "reading" };
  if ("proposal" in kept) {
    if (kept.base !== script || !draftHasChanges(kept.proposal, script)) return { view: "reading" };
    return { view: "proposal", proposal: kept.proposal, request: kept.request, compare: "suggested" };
  }
  if (!draftHasChanges(kept.draft, kept.base) || !draftHasChanges(kept.draft, script)) return { view: "reading" };
  return { view: "editing", draft: kept.draft, base: script, changed: kept.base !== script };
}
