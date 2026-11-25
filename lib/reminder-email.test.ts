import { describe, expect, it } from "vitest";
import { buildReminderEmail } from "./reminder-email";

describe("buildReminderEmail", () => {
  it.each([
    {
      locale: "vi" as const,
      kind: "daily" as const,
      subject: "Ngày 6: Practice title — 90 giây hôm nay nhé",
    },
    {
      locale: "vi" as const,
      kind: "streak_risk" as const,
      subject: "Đừng để mất chuỗi 5 ngày 🔥",
    },
    {
      locale: "en" as const,
      kind: "daily" as const,
      subject: "Day 6: Practice title — your 90 seconds today",
    },
    {
      locale: "en" as const,
      kind: "streak_risk" as const,
      subject: "Keep your 5-day streak alive 🔥",
    },
  ])("builds the $locale $kind subject and CTA", ({ locale, kind, subject }) => {
    const email = buildReminderEmail({
      locale,
      kind,
      dayNumber: 6,
      dayTitle: "Practice title",
      streak: 5,
      appUrl: "https://app.example/",
      unsubscribeUrl: "https://app.example/api/reminders/unsubscribe?token=secret",
    });

    expect(email.subject).toBe(subject);
    expect(email.text).toContain("https://app.example/day/6");
    expect(email.html).toContain('href="https://app.example/day/6"');
  });

  it("escapes the title in HTML", () => {
    const email = buildReminderEmail({
      locale: "en",
      kind: "daily",
      dayNumber: 2,
      dayTitle: `<script>alert("x") & 'y'</script>`,
      streak: 0,
      appUrl: "https://app.example",
      unsubscribeUrl: "https://app.example/unsubscribe",
    });

    expect(email.subject).toContain(`<script>alert("x") & 'y'</script>`);
    expect(email.html).toContain("&lt;script&gt;alert(&quot;x&quot;) &amp; &#39;y&#39;&lt;/script&gt;");
    expect(email.html).not.toContain("<script>");
  });

  it("includes the unsubscribe URL in text and HTML", () => {
    const unsubscribeUrl = "https://app.example/api/reminders/unsubscribe?token=token-1";
    const email = buildReminderEmail({
      locale: "vi",
      kind: "daily",
      dayNumber: 1,
      dayTitle: "Practice title",
      streak: 0,
      appUrl: "https://app.example",
      unsubscribeUrl,
    });

    expect(email.text).toContain(unsubscribeUrl);
    expect(email.html).toContain(`href="${unsubscribeUrl}"`);
  });
});
