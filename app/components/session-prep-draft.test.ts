import { describe, expect, it } from "vitest";
import { clearDraft, draftHasChanges, draftKey, keepDraft, openingCard, readDraft } from "./session-prep-draft";

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() { return items.size; },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => Array.from(items.keys())[index] ?? null,
    removeItem: (key) => { items.delete(key); },
    setItem: (key, value) => { items.set(key, value); },
  };
}

const blocked = {
  getItem: () => { throw new Error("blocked"); },
  setItem: () => { throw new Error("blocked"); },
  removeItem: () => { throw new Error("blocked"); },
} as unknown as Storage;

describe("the draft kept on the device", () => {
  it("keeps one draft per journey and day, and clears it", () => {
    const storage = memoryStorage();
    const key = draftKey("journey-1", 9);
    expect(key).toBe("s30_prep_draft:journey-1:9");
    keepDraft(storage, key, { draft: "Mine.", base: "Theirs." });
    expect(readDraft(storage, key)).toEqual({ draft: "Mine.", base: "Theirs." });
    expect(readDraft(storage, draftKey("journey-1", 10))).toBeNull();
    clearDraft(storage, key);
    expect(readDraft(storage, key)).toBeNull();
  });

  it("reads nothing from blocked storage, missing storage or another shape, and never throws", () => {
    const storage = memoryStorage();
    storage.setItem("a", "{not json");
    storage.setItem("b", JSON.stringify({ draft: 3, base: null }));
    storage.setItem("c", JSON.stringify({ draft: "x", base: 4 }));
    expect([readDraft(storage, "a"), readDraft(storage, "b"), readDraft(storage, "c")]).toEqual([null, null, null]);
    expect(readDraft(null, "a")).toBeNull();
    expect(readDraft(blocked, "a")).toBeNull();
    expect(() => keepDraft(blocked, "a", { draft: "x", base: null })).not.toThrow();
    expect(() => clearDraft(blocked, "a")).not.toThrow();
  });

  it("opens the editor on a kept draft, with the changed notice when the script moved on", () => {
    expect(openingCard("Saved.", null)).toEqual({ view: "reading" });
    expect(openingCard("Saved.", { draft: "Saved.", base: "Older." })).toEqual({ view: "reading" });
    expect(openingCard("Saved.", { draft: "Mine.", base: "Saved." })).toEqual({ view: "editing", draft: "Mine.", base: "Saved.", changed: false });
    expect(openingCard("Newer.", { draft: "Mine.", base: "Saved." })).toEqual({ view: "editing", draft: "Mine.", base: "Newer.", changed: true });
    expect(openingCard(null, { draft: "My own.", base: null })).toEqual({ view: "editing", draft: "My own.", base: null, changed: false });
  });

  it("keeps nothing from an editor left as it was, so an untouched older script never returns as a draft", () => {
    expect(draftHasChanges("Saved.", "Saved.")).toBe(false);
    expect(draftHasChanges("  Saved.\r\n", "Saved.")).toBe(false);
    expect(draftHasChanges(" \n", null)).toBe(false);
    expect(draftHasChanges("Mine.", "Saved.")).toBe(true);
    expect(draftHasChanges("My own.", null)).toBe(true);
    // Edit opened on "Saved." and left untouched, then the script changed on another device.
    expect(openingCard("Newer.", { draft: "Saved.", base: "Saved." })).toEqual({ view: "reading" });
    // "Write my own" opened and left empty, before or after the day got a script.
    expect(openingCard(null, { draft: "", base: null })).toEqual({ view: "reading" });
    expect(openingCard("Newer.", { draft: "", base: null })).toEqual({ view: "reading" });
  });
});
