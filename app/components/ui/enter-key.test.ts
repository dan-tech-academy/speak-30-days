import { describe, expect, it } from "vitest";
import { isSubmitEnter } from "./enter-key";

const press = (key: string, keyCode: number, isComposing = false) => ({ key, keyCode, nativeEvent: { isComposing } });

describe("an Enter that submits", () => {
  it("submits on a plain Enter", () => {
    expect(isSubmitEnter(press("Enter", 13))).toBe(true);
  });

  it("leaves the Enter that confirms an input method's word to the input method", () => {
    // Chrome and Firefox: the keydown still belongs to the composition.
    expect(isSubmitEnter(press("Enter", 229, true))).toBe(false);
    // Safari: the composition has ended, and the key carries code 229.
    expect(isSubmitEnter(press("Enter", 229))).toBe(false);
  });

  it("ignores every other key", () => {
    expect(isSubmitEnter(press("a", 65))).toBe(false);
    expect(isSubmitEnter(press(" ", 32))).toBe(false);
  });
});
