import { describe, expect, it } from "vitest";
import { mailAddress } from "./mail-address";

describe("mailAddress", () => {
  it("splits a named address into its name and address", () => {
    expect(mailAddress("30speaks.app <hello@30speaks.app>")).toEqual({ name: "30speaks.app", email: "hello@30speaks.app" });
  });

  it("keeps a bare address as it is", () => {
    expect(mailAddress("hello@example.com")).toBe("hello@example.com");
  });
});
