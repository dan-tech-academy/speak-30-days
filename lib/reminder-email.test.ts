import { describe, expect, it } from "vitest";
import { buildReminderEmail, reminderSubject } from "./reminder-email";

const journeys = [
  { name: "Explain code on camera", day_number: 9, day_title: "The demo that broke in front of 40 developers" },
  { name: "Pitch my side project", day_number: 4, day_title: "The problem, in one sentence" },
];

describe("buildReminderEmail", () => {
  it("counts the waiting takes in the subject", () => {
    expect(reminderSubject(2)).toBe("2 takes are waiting today");
    expect(reminderSubject(1)).toBe("1 take is waiting today");
    expect(reminderSubject(3)).toBe("3 takes are waiting today");
  });

  it("lists every waiting journey with its day, as the design's mail does", () => {
    const email = buildReminderEmail({ journeys, appUrl: "https://app.example/", unsubscribeUrl: "https://app.example/unsubscribe?token=t" });
    expect(email.subject).toBe("2 takes are waiting today");
    expect(email.text).toBe([
      "Explain code on camera\nDay 9: The demo that broke in front of 40 developers",
      "Pitch my side project\nDay 4: The problem, in one sentence",
      "Open today: https://app.example/today",
      "Turn off reminders: https://app.example/unsubscribe?token=t",
    ].join("\n\n"));
    expect(email.html).toContain("Explain code on camera");
    expect(email.html).toContain("Day 4: The problem, in one sentence");
    expect(email.html).toContain('href="https://app.example/today"');
    expect(email.html).toContain(">Open today<");
    expect(email.html).toContain(">Turn off reminders<");
    expect(email.html).toContain("30speaks.app");
  });

  it("is English only and mentions no streak", () => {
    const email = buildReminderEmail({ journeys: journeys.slice(0, 1), appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u" });
    expect(email.subject).toBe("1 take is waiting today");
    for (const part of [email.subject, email.text, email.html]) {
      expect(part.toLowerCase()).not.toContain("streak");
      expect(part).not.toMatch(/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i);
    }
  });

  it("escapes journey names and titles in HTML", () => {
    const email = buildReminderEmail({
      journeys: [{ name: "<b>Bold</b>", day_number: 2, day_title: `<script>alert("x") & 'y'</script>` }],
      appUrl: "https://app.example",
      unsubscribeUrl: "https://app.example/unsubscribe",
    });
    expect(email.text).toContain(`<script>alert("x") & 'y'</script>`);
    expect(email.html).toContain("&lt;script&gt;alert(&quot;x&quot;) &amp; &#39;y&#39;&lt;/script&gt;");
    expect(email.html).toContain("&lt;b&gt;Bold&lt;/b&gt;");
    expect(email.html).not.toContain("<script>");
  });

  it("includes the unsubscribe URL in text and HTML", () => {
    const unsubscribeUrl = "https://app.example/unsubscribe?token=token-1";
    const email = buildReminderEmail({ journeys, appUrl: "https://app.example", unsubscribeUrl });
    expect(email.text).toContain(unsubscribeUrl);
    expect(email.html).toContain(`href="${unsubscribeUrl}"`);
  });

  it("refuses to build a reminder with nothing waiting", () => {
    expect(() => buildReminderEmail({ journeys: [], appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u" })).toThrow(RangeError);
  });
});
