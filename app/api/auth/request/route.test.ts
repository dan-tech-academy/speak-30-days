import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({} as Record<string, unknown>));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import { SqliteD1 } from "@/lib/testing/sqlite-d1";
import { POST as verify } from "../verify/route";
import { POST } from "./route";

type SentMail = { from: unknown; replyTo?: unknown; to: string; subject: string };

const MINUTE = 60_000;
const start = Date.parse("2026-12-05T12:00:00Z");
const send = vi.fn<(mail: SentMail) => Promise<unknown>>();
let db: SqliteD1;

/** Asks for a code `after` the start, from a visitor at `ip`. */
async function ask(email: unknown, { after = 0, ip = "203.0.113.7" as string | null } = {}) {
  vi.setSystemTime(start + after);
  const answer = await POST(new Request("https://30speaks.app/api/auth/request", {
    method: "POST",
    headers: { "content-type": "application/json", ...(ip ? { "cf-connecting-ip": ip } : {}) },
    body: JSON.stringify({ email }),
  }));
  return [answer.status, await answer.json()];
}

/** The code in the last mail, whose subject starts with it: "481 902 is your 30speaks.app sign-in code". */
const lastCode = () => (send.mock.lastCall?.[0].subject ?? "").slice(0, 7).replace(" ", "");

async function enter(email: string, code: string) {
  const answer = await verify(new Request("https://30speaks.app/api/auth/verify", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, code }),
  }));
  return [answer.status, await answer.json()];
}

async function signIn(email: string, code: string) {
  expect((await enter(email, code))[0]).toBe(200);
}

const mailFailure = (code: string) => Object.assign(new Error(`dan@example.com: ${code}`), { code });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  db = new SqliteD1().migrate();
  send.mockReset().mockResolvedValue({ messageId: "1" });
  Object.assign(workerEnv, {
    APP_ENV: "production",
    DB: db.binding(),
    EMAIL: { send },
    EMAIL_FROM: "30speaks.app <noreply@30speaks.app>",
    EMAIL_REPLY_TO: "30speaks.app <hello@30speaks.app>",
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("POST /api/auth/request", () => {
  it("mails a code that signs the person in", async () => {
    expect(await ask(" Dan@Example.com ")).toEqual([200, { ok: true }]);
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.lastCall?.[0]).toMatchObject({
      from: { name: "30speaks.app", email: "noreply@30speaks.app" },
      replyTo: { name: "30speaks.app", email: "hello@30speaks.app" },
      to: "dan@example.com",
    });
    await signIn("dan@example.com", lastCode());
  });

  it("refuses something that is not an address, without counting it", async () => {
    for (const email of ["dan", "dan@example", "dan @example.com", "", 7, undefined]) {
      expect(await ask(email)).toEqual([400, { error: "invalid_email" }]);
    }
    expect(send).not.toHaveBeenCalled();
    expect(await ask("dan@example.com")).toEqual([200, { ok: true }]);
  });

  it("says how long to wait before another code, and keeps the last one working", async () => {
    await ask("dan@example.com");
    expect(await ask("dan@example.com", { after: 6000 }))
      .toEqual([429, { error: "rate_limited", retry_after: 24, code_valid: true }]);
    expect(send).toHaveBeenCalledOnce();
    await signIn("dan@example.com", lastCode());
  });

  it("says when the last code is too old or had five wrong tries", async () => {
    for (let index = 0; index < 5; index += 1) await ask("dan@example.com", { after: index * MINUTE });
    expect((await ask("dan@example.com", { after: 13 * MINUTE }))[1]).toMatchObject({ code_valid: true });
    expect((await ask("dan@example.com", { after: 14 * MINUTE }))[1]).toMatchObject({ code_valid: false });

    await ask("kim@example.com");
    const wrong = lastCode() === "000000" ? "000001" : "000000";
    for (let tries = 1; tries <= 5; tries += 1) {
      expect((await ask("kim@example.com", { after: 1000 }))[1]).toMatchObject({ code_valid: true });
      expect(await enter("kim@example.com", wrong)).toEqual([400, { error: "invalid_code" }]);
    }
    expect((await ask("kim@example.com", { after: 1000 }))[1]).toMatchObject({ code_valid: false });
  });

  it("sends one address five codes an hour, even when each one signs in", async () => {
    for (let index = 0; index < 5; index += 1) {
      expect(await ask("dan@example.com", { after: index * MINUTE })).toEqual([200, { ok: true }]);
      await signIn("dan@example.com", lastCode());
    }
    expect(await ask("dan@example.com", { after: 5 * MINUTE, ip: "198.51.100.4" }))
      .toEqual([429, { error: "rate_limited", retry_after: 55 * 60, code_valid: false }]);
    expect(send).toHaveBeenCalledTimes(5);
  });

  it("sends one network fifty codes an hour, counting an IPv6 /64 as one", async () => {
    for (let index = 0; index < 50; index += 1) {
      expect(await ask(`person-${index}@example.com`, { ip: `2001:db8:12:3400::${index + 1}` })).toEqual([200, { ok: true }]);
    }
    expect(await ask("one.more@example.com", { ip: "2001:db8:12:3400:a:b:c:d" }))
      .toEqual([429, { error: "rate_limited", retry_after: 60 * 60, code_valid: false }]);
    expect(await ask("one.more@example.com", { ip: "2001:db8:12:3401::1" })).toEqual([200, { ok: true }]);
  });

  it("logs why a mail failed, without the address, and lets the person ask again", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    send.mockRejectedValue(mailFailure("E_DAILY_LIMIT_EXCEEDED"));
    for (let index = 0; index < 6; index += 1) {
      expect(await ask("dan@example.com", { after: index * 1000 })).toEqual([503, { error: "email_unavailable" }]);
    }
    expect(error).toHaveBeenLastCalledWith("Sign-in mail failed", "E_DAILY_LIMIT_EXCEEDED");
    send.mockResolvedValue({ messageId: "2" });
    expect(await ask("dan@example.com", { after: 6000 })).toEqual([200, { ok: true }]);
  });

  it("takes no guesses at a code that could not be sent, and keeps the last one working", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await ask("dan@example.com");
    const last = lastCode();
    send.mockRejectedValue(mailFailure("E_RECIPIENT_SUPPRESSED"));
    for (let index = 1; index <= 3; index += 1) {
      expect(await ask("dan@example.com", { after: index * MINUTE })).toEqual([503, { error: "email_unavailable" }]);
      expect(await enter("dan@example.com", lastCode())).toEqual([400, { error: "invalid_code" }]);
    }
    await signIn("dan@example.com", last);

    await ask("blocked@example.com");
    expect(await enter("blocked@example.com", lastCode())).toEqual([400, { error: "code_expired" }]);
  });

  it("stops a network that keeps asking for an address Cloudflare blocks", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    send.mockRejectedValue(mailFailure("E_RECIPIENT_SUPPRESSED"));
    for (let index = 0; index < 50; index += 1) {
      expect(await ask("blocked@example.com", { after: index * 1000 })).toEqual([503, { error: "email_unavailable" }]);
    }
    expect(await ask("blocked@example.com", { after: MINUTE }))
      .toEqual([429, { error: "rate_limited", retry_after: 59 * 60, code_valid: false }]);
    expect(send).toHaveBeenCalledTimes(50);
  });

  it("counts a mail the mailbox's own server turned down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    send.mockRejectedValue(mailFailure("E_DELIVERY_FAILED"));
    expect(await ask("nobody@example.com")).toEqual([503, { error: "email_unavailable" }]);
    expect(await ask("nobody@example.com", { after: 1000 }))
      .toEqual([429, { error: "rate_limited", retry_after: 29, code_valid: false }]);
  });
});
