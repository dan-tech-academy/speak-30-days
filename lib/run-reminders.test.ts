import { beforeEach, describe, expect, it, vi } from "vitest";
import { SqliteD1 } from "./testing/sqlite-d1";
import { runReminders, type ReminderRunnerEnv } from "./run-reminders";

type SentMail = { from: unknown; replyTo?: unknown; to: string; subject: string; text: string; html: string; headers: Record<string, string> };

let db: SqliteD1;
let sent: SentMail[];

function environment(overrides: Partial<ReminderRunnerEnv> = {}): ReminderRunnerEnv {
  const email = { send: async (message: SentMail) => { sent.push(message); } };
  return {
    DB: db.binding(),
    // The test double implements the one call the runner makes.
    EMAIL: email as unknown as SendEmail,
    EMAIL_FROM: "",
    APP_URL: "https://app.example/",
    APP_ENV: "production",
    ...overrides,
  };
}

const at = (time: string) => new Date(`2026-11-29T${time}:00+07:00`);

beforeEach(() => {
  db = new SqliteD1().migrate({ seed: true });
  sent = [];
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});

describe("the daily reminder", () => {
  it("sends one mail per person at 8:00 PM listing every journey still waiting today", async () => {
    const counts = await runReminders(environment({ EMAIL_REPLY_TO: "30speaks.app <hello@30speaks.app>" }), at("20:00"));
    expect(counts).toMatchObject({ sent: 4, failed: 0 });
    const byPerson = Object.fromEntries(sent.map((mail) => [mail.to, mail]));
    expect(Object.keys(byPerson).sort()).toEqual(["dan.after@example.com", "dan@example.com", "free@example.com", "fresh@example.com"]);

    const dan = byPerson["dan@example.com"];
    expect(dan.subject).toBe("2 takes are waiting today");
    expect(dan.from).toEqual({ name: "30speaks.app", email: "noreply@remind.30speaks.app" });
    expect(dan.replyTo).toEqual({ name: "30speaks.app", email: "hello@30speaks.app" });
    const token = /unsubscribe\?token=([0-9a-f]{64})/.exec(dan.text)?.[1] ?? "";
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(dan.text).toBe([
      "30speaks.app",
      "Explain code on camera\nDay 9: The demo that broke in front of 40 developers",
      "Pitch my side project\nDay 4: The problem, in one sentence",
      "Open today: https://app.example/today",
      `Turn off reminders: https://app.example/unsubscribe?token=${token}`,
    ].join("\n\n"));
    expect(dan.html).toContain('href="https://app.example/today"');
    expect(dan.html).toContain(`href="https://app.example/unsubscribe?token=${token}"`);
    expect(dan.headers["List-Unsubscribe"]).toBe(`<https://app.example/api/reminders/unsubscribe?token=${token}>`);

    // Day 9 of the first journey was recorded at 6:46 PM, so only the second journey still waits.
    expect(byPerson["dan.after@example.com"].subject).toBe("1 take is waiting today");
    expect(byPerson["dan.after@example.com"].text).not.toContain("Explain code on camera");
    expect(byPerson["fresh@example.com"].text).toContain("Day 1: Who I am and why I'm here");
  });

  it("leaves Reply-To out when no reply address is set", async () => {
    await runReminders(environment(), at("20:00"));
    expect(sent.length).toBeGreaterThan(0);
    expect(sent.some((mail) => "replyTo" in mail)).toBe(false);
  });

  it("sends nothing to people with no running journey or who turned reminders off", async () => {
    db.sqlite.prepare("UPDATE users SET reminder_enabled = 0 WHERE email = 'free@example.com'").run();
    await runReminders(environment(), at("20:00"));
    expect(sent.map((mail) => mail.to)).not.toContain("free@example.com");
    expect(sent.map((mail) => mail.to)).not.toContain("done@example.com");
    expect(sent.map((mail) => mail.to)).not.toContain("empty@example.com");
  });

  it("sends at most once a day and only in the reminder window", async () => {
    await runReminders(environment(), at("19:45"));
    expect(sent).toEqual([]);
    await runReminders(environment(), at("20:00"));
    await runReminders(environment(), at("20:15"));
    await runReminders(environment(), at("22:45"));
    expect(sent).toHaveLength(4);
    const stamped = db.sqlite.prepare("SELECT reminder_last_sent_date AS date FROM users WHERE email = 'dan@example.com'").get() as { date: string };
    expect(stamped.date).toBe("2026-11-29");
  });

  it("gives the day back when a mail fails, so a later run can retry", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failing = { send: async () => { throw new Error("mail down"); } };
    const counts = await runReminders(environment({ EMAIL: failing as unknown as SendEmail }), at("20:00"));
    expect(counts).toMatchObject({ sent: 0, failed: 4 });
    const stamped = db.sqlite.prepare("SELECT reminder_last_sent_date AS date FROM users WHERE email = 'dan@example.com'").get() as { date: string | null };
    expect(stamped.date).toBeNull();
    await runReminders(environment(), at("20:30"));
    expect(sent).toHaveLength(4);
    error.mockRestore();
  });

  it("logs the mail instead of sending it in development", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    await runReminders(environment({ APP_ENV: "development" }), at("20:00"));
    expect(sent).toEqual([]);
    expect(log.mock.calls.filter(([tag]) => tag === "[dev-reminder-email]")).toHaveLength(4);
  });
});
