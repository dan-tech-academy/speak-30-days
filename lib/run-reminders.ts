import { inReminderWindow, localHour, reminderDecision, reminderStopped, type ReminderJourney } from "./reminders";
import { buildReminderEmail } from "./reminder-email";
import { mailAddress } from "./mail-address";
import { mailErrorCode } from "./mail-error";
import { dateInTimezone } from "./progress";

export type ReminderRunnerEnv = {
  DB: D1Database;
  EMAIL: SendEmail;
  EMAIL_FROM: string;
  /** Where replies go; when unset, the mail carries no Reply-To. */
  EMAIL_REPLY_TO?: string;
  APP_URL: string;
  APP_ENV?: string;
  /** Development only: an ISO time that fixes the clock (see lib/clock.ts). */
  DEV_NOW?: string;
  REMINDERS_PER_RUN?: string;
};

type ReminderUser = {
  id: string;
  email: string;
  timezone: string;
  reminder_hour: number;
  reminder_last_sent_date: string | null;
  reminder_token: string | null;
};

/**
 * Reminders have a sending domain of their own. Cloudflare stops all mail from a domain to an address that
 * marked its mail as spam, so on the sign-in domain one such reminder would also stop the person's codes.
 */
const DEFAULT_SENDER = "30speaks.app <noreply@remind.30speaks.app>";

export async function runReminders(env: ReminderRunnerEnv, now: Date) {
  const limit = reminderLimit(env.REMINDERS_PER_RUN);
  const users = await env.DB.prepare(
    `SELECT u.id, u.email, u.timezone, u.reminder_hour, u.reminder_last_sent_date, u.reminder_token
     FROM users u
     WHERE u.reminder_enabled = 1
       AND EXISTS (
         SELECT 1 FROM plans p JOIN plan_days d ON d.plan_id = p.id
         WHERE p.user_id = u.id AND p.status = 'active' AND d.completed_local_date IS NULL
       )
     ORDER BY u.id`,
  ).all<ReminderUser>();
  const counts = { considered: 0, sent: 0, failed: 0 };
  const inWindow: ReminderUser[] = [];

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
    inWindow.push(user);
  }

  const quietSince = await loadQuietSince(env.DB, inWindow.map((user) => user.id));
  const dueUsers = inWindow.filter((user) => {
    const since = quietSince.get(user.id);
    return since !== undefined && !reminderStopped(since, dateInTimezone(now, user.timezone));
  });
  const journeysByUser = await loadRunningJourneys(env.DB, dueUsers.map((user) => user.id));

  dueUsers.sort((a, b) => (a.reminder_last_sent_date ?? "").localeCompare(b.reminder_last_sent_date ?? ""));
  let attempted = 0;
  for (const user of dueUsers) {
    if (attempted >= limit) break;

    const decision = reminderDecision({
      timezone: user.timezone,
      reminder_hour: user.reminder_hour,
      reminder_last_sent_date: user.reminder_last_sent_date,
      journeys: journeysByUser.get(user.id) ?? [],
    }, now);
    if (!decision.send) continue;

    // Claim today's reminder first so overlapping runs send it once, and only while a listed journey
    // still has nothing recorded today.
    const generatedToken = user.reminder_token ?? randomToken();
    const claim = await env.DB.prepare(
      `UPDATE users SET reminder_last_sent_date = ?,
          reminder_token = COALESCE(reminder_token, ?)
       WHERE id = ? AND reminder_enabled = 1
         AND (reminder_last_sent_date IS NULL OR reminder_last_sent_date <> ?)
         AND EXISTS (
           SELECT 1 FROM json_each(?) waiting
           WHERE NOT EXISTS (
             SELECT 1 FROM plan_days d WHERE d.plan_id = waiting.value AND d.completed_local_date = ?
           )
         )
       RETURNING reminder_token`,
    ).bind(
      decision.local_date,
      generatedToken,
      user.id,
      decision.local_date,
      JSON.stringify(decision.waiting.map((journey) => journey.journey_id)),
      decision.local_date,
    ).first<{ reminder_token: string }>();
    if (!claim) continue;

    attempted += 1;
    const appUrl = env.APP_URL.replace(/\/+$/, "");
    const unsubscribeUrl = `${appUrl}/unsubscribe?token=${encodeURIComponent(claim.reminder_token)}`;
    const oneClickUrl = `${appUrl}/api/reminders/unsubscribe?token=${encodeURIComponent(claim.reminder_token)}`;
    try {
      const email = buildReminderEmail({
        journeys: decision.waiting.map(({ name, day_number, day_title }) => ({ name, day_number, day_title })),
        appUrl,
        unsubscribeUrl,
      });
      if (env.APP_ENV === "development") {
        console.log("[dev-reminder-email]", JSON.stringify({
          to: user.email,
          subject: email.subject,
          text: email.text,
          html: email.html,
        }));
      } else {
        await env.EMAIL.send({
          from: mailAddress(env.EMAIL_FROM || DEFAULT_SENDER),
          ...(env.EMAIL_REPLY_TO ? { replyTo: mailAddress(env.EMAIL_REPLY_TO) } : {}),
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
      // A later run tries again today, except for an address Cloudflare blocks after a complaint or a bounce: some
      // blocks end after a day or a week, so that one is tried again tomorrow.
      if (mailErrorCode(error) !== "E_RECIPIENT_SUPPRESSED") {
        await env.DB.prepare(
          "UPDATE users SET reminder_last_sent_date = ? WHERE id = ? AND reminder_last_sent_date = ?",
        ).bind(user.reminder_last_sent_date, user.id, decision.local_date).run();
      }
      console.error("Reminder email failed", user.id, error);
    }
  }

  console.log("[reminders]", counts);
  return counts;
}

/** The first date of each person's days in a row without a recorded one, as `reminderStopped` takes it. */
async function loadQuietSince(db: D1Database, userIds: string[]): Promise<Map<string, string>> {
  if (userIds.length === 0) return new Map();
  const rows = await db.prepare(
    `SELECT u.id, MAX(
       COALESCE(u.reminder_set_date, ''),
       COALESCE((SELECT MAX(p.start_date) FROM plans p WHERE p.user_id = u.id AND p.status = 'active'), ''),
       COALESCE((SELECT date(MAX(d.completed_local_date), '+1 day')
                 FROM plans p JOIN plan_days d ON d.plan_id = p.id WHERE p.user_id = u.id), '')
     ) AS quiet_since
     FROM users u WHERE u.id IN (SELECT value FROM json_each(?))`,
  ).bind(JSON.stringify(userIds)).all<{ id: string; quiet_since: string }>();
  return new Map(rows.results.map((row) => [row.id, row.quiet_since]));
}

/** Running journeys of the given people, oldest first, with all their days, in two queries. */
async function loadRunningJourneys(db: D1Database, userIds: string[]): Promise<Map<string, ReminderJourney[]>> {
  const byUser = new Map<string, ReminderJourney[]>();
  if (userIds.length === 0) return byUser;
  const plans = await db.prepare(
    `SELECT id, user_id, name, start_date, days FROM plans
     WHERE status = 'active' AND user_id IN (SELECT value FROM json_each(?))
     ORDER BY user_id, created_at, id`,
  ).bind(JSON.stringify(userIds)).all<{ id: string; user_id: string; name: string; start_date: string; days: number }>();
  const byPlan = new Map<string, ReminderJourney>();
  for (const plan of plans.results) {
    const journey: ReminderJourney = { id: plan.id, name: plan.name, start_date: plan.start_date, days: plan.days, day_rows: [] };
    byPlan.set(plan.id, journey);
    byUser.set(plan.user_id, [...(byUser.get(plan.user_id) ?? []), journey]);
  }
  if (byPlan.size > 0) {
    const days = await db.prepare(
      `SELECT plan_id, day_number, title, completed_local_date FROM plan_days
       WHERE plan_id IN (SELECT value FROM json_each(?))
       ORDER BY plan_id, day_number`,
    ).bind(JSON.stringify([...byPlan.keys()])).all<{ plan_id: string; day_number: number; title: string; completed_local_date: string | null }>();
    for (const day of days.results) {
      byPlan.get(day.plan_id)?.day_rows.push({ day_number: day.day_number, title: day.title, completed_local_date: day.completed_local_date });
    }
  }
  console.log(JSON.stringify({ event: "reminders_journeys_batch", users: userIds.length, journeys: byPlan.size }));
  return byUser;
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
