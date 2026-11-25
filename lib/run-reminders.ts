import { inReminderWindow, localHour, reminderDecision } from "./reminders";
import { buildReminderEmail } from "./reminder-email";

export type ReminderRunnerEnv = {
  DB: D1Database;
  EMAIL: SendEmail;
  EMAIL_FROM: string;
  APP_URL: string;
  APP_ENV?: string;
};

type ReminderUser = {
  id: string;
  email: string;
  ui_locale: string;
  timezone: string;
  reminder_hour: number;
  reminder_last_sent_date: string | null;
  reminder_token: string | null;
  plan_id: string;
  start_date: string;
};

export async function runReminders(env: ReminderRunnerEnv, now: Date) {
  const users = await env.DB.prepare(
    `SELECT u.id, u.email, u.ui_locale, u.timezone, u.reminder_hour,
      u.reminder_last_sent_date, u.reminder_token, p.id AS plan_id, p.start_date
     FROM users u JOIN plans p ON p.user_id = u.id AND p.status = 'active'
     WHERE u.reminder_enabled = 1`,
  ).all<ReminderUser>();
  const counts = { considered: 0, sent: 0, failed: 0 };
  let attempted = 0;

  for (const user of users.results) {
    if (attempted >= 200) break;
    counts.considered += 1;

    let hour: number;
    try {
      hour = localHour(now, user.timezone);
    } catch (error) {
      counts.failed += 1;
      console.error("Reminder timezone failed", user.id, error);
      continue;
    }
    if (!inReminderWindow(hour, user.reminder_hour)) continue;

    try {
      const planDays = await env.DB.prepare(
        "SELECT day_number, title, completed_local_date FROM plan_days WHERE plan_id = ? ORDER BY day_number",
      ).bind(user.plan_id).all<{
        day_number: number;
        title: string;
        completed_local_date: string | null;
      }>();
      const decision = reminderDecision({
        timezone: user.timezone,
        reminder_hour: user.reminder_hour,
        reminder_last_sent_date: user.reminder_last_sent_date,
        plan_start_date: user.start_date,
        days: planDays.results,
      }, now);
      if (!decision.send) continue;

      let token = user.reminder_token;
      if (!token) {
        const generatedToken = randomToken();
        await env.DB.prepare(
          "UPDATE users SET reminder_token = ? WHERE id = ? AND reminder_token IS NULL",
        ).bind(generatedToken, user.id).run();
        const tokenRow = await env.DB.prepare("SELECT reminder_token FROM users WHERE id = ?")
          .bind(user.id).first<{ reminder_token: string | null }>();
        token = tokenRow?.reminder_token ?? generatedToken;
      }

      const claim = await env.DB.prepare(
        `UPDATE users SET reminder_last_sent_date = ?
         WHERE id = ? AND (reminder_last_sent_date IS NULL OR reminder_last_sent_date <> ?)`,
      ).bind(decision.local_date, user.id, decision.local_date).run();
      if (claim.meta.changes !== 1) continue;

      attempted += 1;
      const appUrl = env.APP_URL.replace(/\/+$/, "");
      const unsubscribeUrl = `${appUrl}/unsubscribe?token=${encodeURIComponent(token)}`;
      const oneClickUrl = `${appUrl}/api/reminders/unsubscribe?token=${encodeURIComponent(token)}`;
      try {
        const email = buildReminderEmail({
          locale: user.ui_locale === "en" ? "en" : "vi",
          kind: decision.kind,
          dayNumber: decision.day_number,
          dayTitle: decision.day_title,
          streak: decision.streak,
          appUrl: env.APP_URL,
          unsubscribeUrl,
        });
        if (env.APP_ENV === "development") {
          console.log("[dev-reminder-email]", JSON.stringify({
            to: user.email,
            subject: email.subject,
            cta_url: `${env.APP_URL.replace(/\/+$/, "")}/day/${decision.day_number}`,
            text: email.text,
            html: email.html,
          }));
        } else {
          const sender = env.EMAIL_FROM || "Speak 30 Days <noreply@speak.dantech.app>";
          const namedSender = /^(.+?)\s*<([^>]+)>$/.exec(sender);
          await env.EMAIL.send({
            from: namedSender ? { name: namedSender[1].trim(), email: namedSender[2].trim() } : sender,
            to: user.email,
            subject: email.subject,
            text: email.text,
            html: email.html,
            headers: {
              "List-Unsubscribe": `<${oneClickUrl}>`,
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
          });
        }
        counts.sent += 1;
      } catch (error) {
        counts.failed += 1;
        await env.DB.prepare(
          "UPDATE users SET reminder_last_sent_date = ? WHERE id = ? AND reminder_last_sent_date = ?",
        ).bind(user.reminder_last_sent_date, user.id, decision.local_date).run();
        console.error("Reminder email failed", user.id, error);
      }
    } catch (error) {
      counts.failed += 1;
      console.error("Reminder processing failed", user.id, error);
    }
  }

  console.log("[reminders]", counts);
  return counts;
}

function randomToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
