import { beforeEach, describe, expect, it } from "vitest";
import { networkOf, releaseSignInMail, reserveSignInMail } from "./sign-in-limits";
import { migratedTestDatabase } from "./testing/sqlite-d1";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const start = Date.parse("2026-12-05T12:00:00Z");

let database: ReturnType<typeof migratedTestDatabase>;

/** Asks for a mail `after` the start; 0 when it may go out, else the seconds to wait. */
const ask = (email: string, network: string | null, after = 0) => reserveSignInMail(database.db, email, network, start + after);
const counted = () => (database.sqlite.prepare("SELECT COUNT(*) AS mails FROM otp_sends").get() as { mails: number }).mails;

/** Sends `count` mails from one network, each to an address of its own, `gap` apart. */
async function sendFrom(network: string, count: number, gap: number, after = 0) {
  for (let index = 0; index < count; index += 1) {
    expect(await ask(`person-${after + index * gap}@example.com`, network, after + index * gap)).toBe(0);
  }
}

beforeEach(() => {
  database = migratedTestDatabase();
});

describe("mails to one address", () => {
  it("go out 30 seconds apart", async () => {
    expect(await ask("dan@example.com", "203.0.113.7")).toBe(0);
    expect(await ask("dan@example.com", "203.0.113.7", 6 * SECOND)).toBe(24);
    expect(await ask("dan@example.com", "198.51.100.4", 29.5 * SECOND)).toBe(1);
    expect(await ask("dan@example.com", "203.0.113.7", 30 * SECOND)).toBe(0);
  });

  it("stop after five in an hour, from whichever network they are asked", async () => {
    for (let index = 0; index < 5; index += 1) {
      expect(await ask("dan@example.com", `203.0.113.${index}`, index * MINUTE)).toBe(0);
    }
    expect(await ask("dan@example.com", "203.0.113.9", 10 * MINUTE)).toBe(50 * 60);
    expect(await ask("someone.else@example.com", "203.0.113.9", 10 * MINUTE)).toBe(0);
    // The first of the five is an hour old, so one more may go, and then the second sets the wait.
    expect(await ask("dan@example.com", "203.0.113.9", HOUR)).toBe(0);
    expect(await ask("dan@example.com", "203.0.113.9", HOUR + 30 * SECOND)).toBe(30);
  });

  it("do not count while they are refused, so asking again never makes the wait longer", async () => {
    expect(await ask("dan@example.com", "203.0.113.7")).toBe(0);
    for (let second = 1; second < 30; second += 1) {
      expect(await ask("dan@example.com", "203.0.113.7", second * SECOND)).toBe(30 - second);
    }
    expect(counted()).toBe(1);
    expect(await ask("dan@example.com", "203.0.113.7", 30 * SECOND)).toBe(0);
  });

  it("pass one at a time when they are asked for together", async () => {
    const waits = await Promise.all([1, 2, 3].map(() => ask("dan@example.com", "203.0.113.7")));
    expect(waits.filter((wait) => wait === 0)).toHaveLength(1);
    expect(counted()).toBe(1);
  });
});

describe("mails asked for by one network", () => {
  it("stop after fifty in an hour, whatever addresses they go to", async () => {
    await sendFrom("203.0.113.7", 50, SECOND);
    expect(await ask("one.more@example.com", "203.0.113.7", MINUTE)).toBe(59 * 60);
    expect(await ask("one.more@example.com", "198.51.100.4", MINUTE)).toBe(0);
    expect(await ask("another@example.com", "203.0.113.7", HOUR)).toBe(0);
  });

  it("stop after a hundred in a day", async () => {
    for (let hour = 0; hour < 4; hour += 1) await sendFrom("203.0.113.7", 25, SECOND, hour * HOUR);
    expect(await ask("one.more@example.com", "203.0.113.7", 10 * HOUR)).toBe(14 * 60 * 60);
    expect(await ask("one.more@example.com", "203.0.113.7", 24 * HOUR)).toBe(0);
  });

  it("have only their address's limits when the request names no network", async () => {
    for (let index = 0; index < 40; index += 1) expect(await ask(`person-${index}@example.com`, null)).toBe(0);
    expect(await ask("person-0@example.com", null, SECOND)).toBe(29);
  });
});

it("counts a mail that could not be sent for its network only", async () => {
  expect(await ask("kim@example.com", "203.0.113.7")).toBe(0);
  for (let second = 1; second < 50; second += 1) {
    expect(await ask("dan@example.com", "203.0.113.7", second * SECOND)).toBe(0);
    await releaseSignInMail(database.db, "dan@example.com", start + second * SECOND);
  }
  expect(await ask("dan@example.com", "203.0.113.7", MINUTE)).toBe(59 * 60);
  expect(await ask("dan@example.com", "198.51.100.4", MINUTE)).toBe(0);
});

it("keeps no mail for longer than a day", async () => {
  await sendFrom("203.0.113.7", 3, MINUTE);
  expect(await ask("dan@example.com", "198.51.100.4", 24 * HOUR + MINUTE)).toBe(0);
  expect(database.sqlite.prepare("SELECT email FROM otp_sends ORDER BY sent_at").all().map((row) => row.email))
    .toEqual([`person-${2 * MINUTE}@example.com`, "dan@example.com"]);
});

describe("networkOf", () => {
  it("is an IPv4 address itself", () => {
    expect(networkOf("203.0.113.7")).toBe("203.0.113.7");
    expect(networkOf("::ffff:203.0.113.7")).toBe("::ffff:203.0.113.7");
  });

  it("is the /64 of an IPv6 address, however it is written", () => {
    for (const ip of ["2001:db8:12:3400:a:b:c:d", "2001:db8:12:3400::1", "2001:0DB8:0012:3400:0000:0000:0000:0001"]) {
      expect(networkOf(ip)).toBe("2001:db8:12:3400::/64");
    }
    expect(networkOf("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(networkOf("2001:db8::1:2:3:4:5")).toBe("2001:db8:0:1::/64");
    expect(networkOf("::1")).toBe("0:0:0:0::/64");
  });

  it("is null without an address", () => {
    expect(networkOf(null)).toBeNull();
    expect(networkOf("")).toBeNull();
  });
});
