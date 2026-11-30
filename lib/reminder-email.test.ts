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

  it("lists every waiting journey with its day under the wordmark, as the design's mail does", () => {
    const email = buildReminderEmail({ journeys, appUrl: "https://app.example/", unsubscribeUrl: "https://app.example/unsubscribe?token=t" });
    expect(email.subject).toBe("2 takes are waiting today");
    expect(email.text).toBe([
      "30speaks.app",
      "Explain code on camera\nDay 9: The demo that broke in front of 40 developers",
      "Pitch my side project\nDay 4: The problem, in one sentence",
      "Open today: https://app.example/today",
      "Turn off reminders: https://app.example/unsubscribe?token=t",
    ].join("\n\n"));
    const order = [
      ">30speaks.app<",
      ">Explain code on camera<",
      ">Day 9: The demo that broke in front of 40 developers<",
      ">Pitch my side project<",
      ">Day 4: The problem, in one sentence<",
      'href="https://app.example/today"',
      ">Open today<",
      'href="https://app.example/unsubscribe?token=t"',
      ">Turn off reminders<",
    ].map((part) => email.html.indexOf(part));
    expect(order.every((position) => position >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("is a mail-safe document: tables and inline styles, no classes or style sheet", () => {
    const { html, subject } = buildReminderEmail({ journeys, appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u" });
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain('<meta charset="utf-8">');
    expect(html).toContain(`<title>${subject}</title>`);
    expect(html).toContain('role="presentation"');
    expect(html).not.toMatch(/\sclass=|<style/);
    // One black tile per waiting journey, one blue action.
    expect(html.match(/background-color:#000000/g)).toHaveLength(2);
    expect(html.match(/background-color:#0071e3/g)?.length).toBeGreaterThan(0);
  });

  it("is English only and mentions no streak", () => {
    const email = buildReminderEmail({ journeys: journeys.slice(0, 1), appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u" });
    expect(email.subject).toBe("1 take is waiting today");
    expect(email.html.match(/background-color:#000000/g)).toHaveLength(1);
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
    expect(email.html).not.toContain("<b>");
  });

  it("includes the unsubscribe URL in text and HTML, escaped in the attribute", () => {
    const unsubscribeUrl = "https://app.example/unsubscribe?token=token-1&from=mail";
    const email = buildReminderEmail({ journeys, appUrl: "https://app.example", unsubscribeUrl });
    expect(email.text).toContain(unsubscribeUrl);
    expect(email.html).toContain('href="https://app.example/unsubscribe?token=token-1&amp;from=mail"');
  });

  it("refuses to build a reminder with nothing waiting", () => {
    expect(() => buildReminderEmail({ journeys: [], appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u" })).toThrow(RangeError);
  });
});
