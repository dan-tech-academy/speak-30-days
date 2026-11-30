import { describe, expect, it } from "vitest";
import { buildSignInEmail, formatSignInCode } from "./sign-in-email";

describe("the sign-in mail", () => {
  it("writes the code in two groups of three digits, as the design does", () => {
    expect(formatSignInCode("481902")).toBe("481 902");
    expect(formatSignInCode("004213")).toBe("004 213");
  });

  it("refuses anything but six digits", () => {
    for (const code of ["", "48190", "4819021", "48190a", "481 902"]) {
      expect(() => formatSignInCode(code)).toThrow(RangeError);
      expect(() => buildSignInEmail(code)).toThrow(RangeError);
    }
  });

  it("puts the code in the subject and states how long it is valid", () => {
    const mail = buildSignInEmail("481902");
    expect(mail.subject).toBe("481 902 is your 30speaks.app sign-in code");
    expect(mail.text).toBe([
      "30speaks.app",
      "Your sign-in code",
      "481 902",
      "Valid for 10 minutes.",
      "Didn't ask for it? Ignore this email.",
    ].join("\n\n"));
  });

  it("shows the wordmark, the heading, the code, its validity and the line for strangers, in that order", () => {
    const { html, subject } = buildSignInEmail("481902");
    const order = [">30speaks.app<", ">Your sign-in code<", ">481 902<", ">Valid for 10 minutes.<", ">Didn't ask for it? Ignore this email.<"]
      .map((part) => html.indexOf(part));
    expect(order.every((position) => position >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain(`<title>${subject}</title>`);
    expect(html).not.toMatch(/\sclass=|<style/);
    expect(html).not.toMatch(/speak 30 days/i);
  });
});
