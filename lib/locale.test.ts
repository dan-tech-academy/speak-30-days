import { describe, expect, it } from "vitest";
import { resolveLocale } from "./locale";

describe("resolveLocale", () => {
  it("prefers an explicit cookie, then the saved preference", () => {
    expect(resolveLocale({ cookie: "en", userLocale: "vi", acceptLanguage: "vi-VN" })).toBe("en");
    expect(resolveLocale({ cookie: null, userLocale: "en", acceptLanguage: "vi-VN" })).toBe("en");
  });

  it("falls back to the browser language by quality", () => {
    expect(resolveLocale({ acceptLanguage: "en-US,en;q=0.9" })).toBe("en");
    expect(resolveLocale({ acceptLanguage: "vi-VN,vi;q=0.9,en;q=0.8" })).toBe("vi");
    expect(resolveLocale({ acceptLanguage: "en;q=0.5, vi;q=0.9" })).toBe("vi");
    expect(resolveLocale({ acceptLanguage: "fr-FR" })).toBe("en");
  });

  it("defaults to Vietnamese without any signal", () => {
    expect(resolveLocale({})).toBe("vi");
    expect(resolveLocale({ cookie: "de", acceptLanguage: "*" })).toBe("vi");
  });
});
