import { inReminderWindow, localHour, reminderDecision } from "./reminders";
import { buildReminderEmail } from "./reminder-email";
import { dateInTimezone } from "./progress";

export type ReminderRunnerEnv = {
  DB: D1Database;
  EMAIL: SendEmail;
  EMAIL_FROM: string;
  APP_URL: string;
  APP_ENV?: string;
  REMINDERS_PER_RUN?: string;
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
  const limit = reminderLimit(env.REMINDERS_PER_RUN);
  const users = await env.DB.prepare(
    `SELECT u.id, u.email, u.ui_locale, u.timezone, u.reminder_hour,
      u.reminder_last_sent_date, u.reminder_token, p.id AS plan_id, p.start_date
     FROM users u JOIN plans p ON p.user_id = u.id AND p.status = 'active'
     WHERE u.reminder_enabled = 1
       AND EXISTS (
         SELECT 1 FROM plan_days d
         WHERE d.plan_id = p.id AND d.completed_local_date IS NULL
       )
     ORDER BY u.id`,
  ).all<ReminderUser>();
  const counts = { considered: 0, sent: 0, failed: 0 };
  const dueUsers: ReminderUser[] = [];

  for (const user of users.results) {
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
    if (user.reminder_last_sent_date === dateInTimezone(now, user.timezone)) continue;
    dueUsers.push(user);
  }

  const daysByPlan = new Map<string, Array<{
    day_number: number;
    title: string;
    completed_local_date: string | null;
  }>>();
  let planDayRows = 0;
  if (dueUsers.length > 0) {
    const planDays = await env.DB.prepare(
      `SELECT plan_id, day_number, title, completed_local_date
       FROM plan_days
       WHERE plan_id IN (SELECT value FROM json_each(?))
       ORDER BY plan_id, day_number`,
    ).bind(JSON.stringify(dueUsers.map((user) => user.plan_id))).all<{
      plan_id: string;
      day_number: number;
      title: string;
      completed_local_date: string | null;
    }>();
    planDayRows = planDays.results.length;
    for (const day of planDays.results) {
      const days = daysByPlan.get(day.plan_id) ?? [];
      days.push({
        day_number: day.day_number,
        title: day.title,
        completed_local_date: day.completed_local_date,
      });
      daysByPlan.set(day.plan_id, days);
    }
  }
  console.log(JSON.stringify({
    event: "reminders_plan_days_batch",
    query_count: dueUsers.length > 0 ? 1 : 0,
    plans: dueUsers.length,
    rows: planDayRows,
  }));

  dueUsers.sort((a, b) => (a.reminder_last_sent_date ?? "").localeCompare(b.reminder_last_sent_date ?? ""));
  let attempted = 0;
  for (const user of dueUsers) {
    if (attempted >= limit) break;

    const decision = reminderDecision({
      timezone: user.timezone,
      reminder_hour: user.reminder_hour,
      reminder_last_sent_date: user.reminder_last_sent_date,
      plan_start_date: user.start_date,
      days: daysByPlan.get(user.plan_id) ?? [],
    }, now);
    if (!decision.send) continue;

    const generatedToken = user.reminder_token ?? randomToken();
    const claim = await env.DB.prepare(
      `UPDATE users SET reminder_last_sent_date = ?,
          reminder_token = COALESCE(reminder_token, ?)
       WHERE id = ? AND reminder_enabled = 1
         AND (reminder_last_sent_date IS NULL OR reminder_last_sent_date <> ?)
         AND NOT EXISTS (
           SELECT 1 FROM plan_days WHERE plan_id = ? AND completed_local_date = ?
         )
       RETURNING reminder_token`,
    ).bind(decision.local_date, generatedToken, user.id, decision.local_date, user.plan_id, decision.local_date)
      .first<{ reminder_token: string }>();
    if (!claim) continue;

    attempted += 1;
    const appUrl = env.APP_URL.replace(/\/+$/, "");
    const unsubscribeUrl = `${appUrl}/unsubscribe?token=${encodeURIComponent(claim.reminder_token)}`;
    const oneClickUrl = `${appUrl}/api/reminders/unsubscribe?token=${encodeURIComponent(claim.reminder_token)}`;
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
  }

  console.log("[reminders]", counts);
  return counts;
}

function reminderLimit(value: string | undefined): number {
  if (!value || !/^\d+$/.test(value)) return 20;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 20;
}

function randomToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
