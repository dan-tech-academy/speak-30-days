import { MAIL_CAPTION_STYLE, MAIL_COLOR, MAIL_FONT, escapeHtml, mailDocument } from "./mail-layout";

/** A journey listed in the reminder: its name and the day that waits ("Day 9: <title>"). */
export type ReminderEmailJourney = { name: string; day_number: number; day_title: string };

export type ReminderEmail = { subject: string; text: string; html: string };

/** "2 takes are waiting today"; "1 take is waiting today" when one journey waits. */
export function reminderSubject(waiting: number): string {
  return waiting === 1 ? "1 take is waiting today" : `${waiting} takes are waiting today`;
}

const dayLine = (journey: ReminderEmailJourney) => `Day ${journey.day_number}: ${journey.day_title}`;

/** One waiting journey as a black tile: its name as the headline and the day that waits. */
function journeyTile(journey: ReminderEmailJourney): string {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:${MAIL_COLOR.studio};border-radius:28px;"><tr><td style="padding:22px;">`
    + `<p style="margin:0;${MAIL_FONT}font-size:21px;line-height:26px;font-weight:700;letter-spacing:-0.42px;color:${MAIL_COLOR.studioInk};">${escapeHtml(journey.name)}</p>`
    + `<p style="margin:6px 0 0;${MAIL_FONT}font-size:14px;line-height:21px;color:${MAIL_COLOR.studioInk2};">${escapeHtml(dayLine(journey))}</p>`
    + `</td></tr></table>`;
}

/** The main action: a blue pill as wide as the card, 56px tall. */
function openTodayButton(url: string): string {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" style="border-radius:999px;background-color:${MAIL_COLOR.accent};">`
    + `<a href="${escapeHtml(url)}" style="display:block;padding:18px 28px;border-radius:999px;${MAIL_FONT}font-size:17px;line-height:20px;font-weight:600;letter-spacing:-0.085px;color:#ffffff;text-align:center;text-decoration:none;">Open today</a>`
    + `</td></tr></table>`;
}

/** The quiet link at the end, with a touch area 44px tall. */
function turnOffLink(url: string): string {
  return `<p style="margin:0;${MAIL_CAPTION_STYLE}"><a href="${escapeHtml(url)}" style="display:inline-block;${MAIL_FONT}font-size:13px;line-height:44px;font-weight:600;color:${MAIL_COLOR.accentText};text-decoration:none;">Turn off reminders</a></p>`;
}

/**
 * The daily reminder, as the Emails artboard draws it: the wordmark, one black tile per waiting
 * journey, the action "Open today" and the link "Turn off reminders".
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
  const subject = reminderSubject(journeys.length);
  const todayUrl = `${appUrl.replace(/\/+$/, "")}/today`;
  const text = [
    "30speaks.app",
    ...journeys.map((journey) => `${journey.name}\n${dayLine(journey)}`),
    `Open today: ${todayUrl}`,
    `Turn off reminders: ${unsubscribeUrl}`,
  ].join("\n\n");
  const html = mailDocument({
    title: subject,
    blocks: [...journeys.map(journeyTile), openTodayButton(todayUrl), turnOffLink(unsubscribeUrl)],
  });
  return { subject, text, html };
}
