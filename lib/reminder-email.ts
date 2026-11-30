/** A journey listed in the reminder: its name and the day that waits ("Day 9: <title>"). */
export type ReminderEmailJourney = { name: string; day_number: number; day_title: string };

export type ReminderEmail = { subject: string; text: string; html: string };

/** "2 takes are waiting today"; "1 take is waiting today" when one journey waits. */
export function reminderSubject(waiting: number): string {
  return waiting === 1 ? "1 take is waiting today" : `${waiting} takes are waiting today`;
}

/**
 * The daily reminder: one block per waiting journey, the action "Open today" and the link
 * "Turn off reminders". The HTML follows the order of the Emails artboard.
 */
export function buildReminderEmail({
  journeys,
  appUrl,
  unsubscribeUrl,
}: {
  journeys: ReminderEmailJourney[];
  appUrl: string;
  unsubscribeUrl: string;
}): ReminderEmail {
  if (journeys.length === 0) throw new RangeError("A reminder lists at least one waiting journey");
  const todayUrl = `${appUrl.replace(/\/+$/, "")}/today`;
  const dayLine = (journey: ReminderEmailJourney) => `Day ${journey.day_number}: ${journey.day_title}`;
  const text = [
    ...journeys.map((journey) => `${journey.name}\n${dayLine(journey)}`),
    `Open today: ${todayUrl}`,
    `Turn off reminders: ${unsubscribeUrl}`,
  ].join("\n\n");
  const tiles = journeys.map((journey) => `
        <tr><td style="padding:0 0 12px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#000000;border-radius:24px;">
            <tr><td style="padding:20px 22px;">
              <p style="margin:0 0 6px;color:#f5f5f7;font-size:21px;line-height:1.2;font-weight:700;">${escapeHtml(journey.name)}</p>
              <p style="margin:0;color:#a1a1a6;font-size:14px;line-height:1.4;">${escapeHtml(dayLine(journey))}</p>
            </td></tr>
          </table>
        </td></tr>`).join("");
  const html = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f5f5f7;font-family:'Be Vietnam Pro',Arial,sans-serif;color:#1d1d1f;">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border-radius:28px;">
      <tr><td style="padding:28px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr><td style="padding:0 0 20px;font-size:16px;font-weight:700;color:#1d1d1f;">30speaks.app</td></tr>${tiles}
          <tr><td style="padding:8px 0 20px;">
            <a href="${escapeHtml(todayUrl)}" style="display:block;padding:15px 22px;border-radius:999px;background-color:#0071e3;color:#ffffff;text-align:center;text-decoration:none;font-size:16px;font-weight:600;">Open today</a>
          </td></tr>
          <tr><td style="font-size:12.5px;line-height:1.5;"><a href="${escapeHtml(unsubscribeUrl)}" style="color:#0066cc;text-decoration:none;">Turn off reminders</a></td></tr>
        </table>
      </td></tr>
    </table>
  </td></tr>
</table>`;
  return { subject: reminderSubject(journeys.length), text, html };
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  })[character]!);
}
