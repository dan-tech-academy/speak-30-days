import { describe, expect, it } from "vitest";
import { clearAllKept, clearKept, draftHasChanges, draftKey, keepOnDevice, keptOf, openingCard, readKept } from "./session-prep-draft";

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
  get length(): number { throw new Error("blocked"); },
  key: () => { throw new Error("blocked"); },
  getItem: () => { throw new Error("blocked"); },
  setItem: () => { throw new Error("blocked"); },
  removeItem: () => { throw new Error("blocked"); },
} as unknown as Storage;

describe("the draft kept on the device", () => {
  it("keeps one draft per journey and day, and clears it", () => {
    const storage = memoryStorage();
    const key = draftKey("journey-1", 9);
    expect(key).toBe("s30_prep_draft:journey-1:9");
    keepOnDevice(storage, key, { draft: "Mine.", base: "Theirs." });
    expect(readKept(storage, key)).toEqual({ draft: "Mine.", base: "Theirs." });
    expect(readKept(storage, draftKey("journey-1", 10))).toBeNull();
    clearKept(storage, key);
    expect(readKept(storage, key)).toBeNull();
  });

  it("reads nothing from blocked storage, missing storage or another shape, and never throws", () => {
    const storage = memoryStorage();
    storage.setItem("a", "{not json");
    storage.setItem("b", JSON.stringify({ draft: 3, base: null }));
    storage.setItem("c", JSON.stringify({ draft: "x", base: 4 }));
    expect([readKept(storage, "a"), readKept(storage, "b"), readKept(storage, "c")]).toEqual([null, null, null]);
    expect(readKept(null, "a")).toBeNull();
    expect(readKept(blocked, "a")).toBeNull();
    expect(() => keepOnDevice(blocked, "a", { draft: "x", base: null })).not.toThrow();
    expect(() => clearKept(blocked, "a")).not.toThrow();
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

describe("the proposal kept on the device", () => {
  const proposal = { proposal: "Shorter.", request: "Make it shorter", base: "Saved." };

  it("keeps the coach's proposal in the day's place, with its request and the script it changes", () => {
    const storage = memoryStorage();
    const key = draftKey("journey-1", 9);
    keepOnDevice(storage, key, proposal);
    expect(readKept(storage, key)).toEqual(proposal);
    storage.setItem("d", JSON.stringify({ proposal: "x", request: "y", base: null }));
    storage.setItem("e", JSON.stringify({ proposal: "x", base: "Saved." }));
    expect([readKept(storage, "d"), readKept(storage, "e")]).toEqual([null, null]);
  });

  it("keeps what the card holds: a draft with changes or a proposal, and nothing else", () => {
    expect(keptOf({ view: "reading" }, "Saved.")).toBeNull();
    expect(keptOf({ view: "editing", draft: "Saved.", base: "Saved.", changed: false }, "Saved.")).toBeNull();
    expect(keptOf({ view: "editing", draft: "Mine.", base: "Saved.", changed: false }, "Saved.")).toEqual({ draft: "Mine.", base: "Saved." });
    expect(keptOf({ view: "proposal", proposal: "Shorter.", request: "Make it shorter", compare: "current" }, "Saved.")).toEqual(proposal);
  });

  it("opens a kept proposal again while the script is the one it changes, and drops it once the script moved on", () => {
    expect(openingCard("Saved.", proposal)).toEqual({ view: "proposal", proposal: "Shorter.", request: "Make it shorter", compare: "suggested" });
    // Applying it now would put a revision of "Saved." over "Newer.".
    expect(openingCard("Newer.", proposal)).toEqual({ view: "reading" });
    expect(openingCard(null, proposal)).toEqual({ view: "reading" });
    // A proposal no different from the script has nothing to apply.
    expect(openingCard("Shorter.", { ...proposal, base: "Shorter." })).toEqual({ view: "reading" });
  });
});

describe("signing out", () => {
  it("clears every draft and proposal kept on the device and leaves the rest", () => {
    const storage = memoryStorage();
    keepOnDevice(storage, draftKey("journey-1", 9), { draft: "Mine.", base: "Saved." });
    keepOnDevice(storage, draftKey("journey-2", 3), { proposal: "Shorter.", request: "Make it shorter", base: "Saved." });
    storage.setItem("s30_mode", "audio");
    clearAllKept(storage);
    expect(storage.length).toBe(1);
    expect(storage.getItem("s30_mode")).toBe("audio");
    expect(() => clearAllKept(blocked)).not.toThrow();
    expect(() => clearAllKept(null)).not.toThrow();
  });
});
