import { RESEND_SECONDS } from "./onboarding-flow";

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

/**
 * How many sign-in mails may go to one address, and how many one network may ask for. Anyone can type any
 * address into the sign-in screen, and mail that bounces or that nobody asked for makes mailboxes distrust
 * the domain every code comes from. A network is allowed more, because a class, an office or a mobile
 * carrier can share one.
 */
const LIMITS: ReadonlyArray<{ by: "email" | "network"; mails: number; within: number }> = [
  { by: "email", mails: 1, within: RESEND_SECONDS * 1000 },
  { by: "email", mails: 5, within: HOUR },
  { by: "network", mails: 50, within: HOUR },
  { by: "network", mails: 100, within: DAY },
];

/** When every limit lets the next mail out: each waits for the oldest of its latest mails to leave its period. */
const NEXT_MAIL = `MAX(${LIMITS.map(({ by, mails, within }) => `COALESCE((
  SELECT sent_at + ${within} FROM otp_sends WHERE ${by} = ? ORDER BY sent_at DESC LIMIT 1 OFFSET ${mails - 1}
), 0)`).join(", ")})`;

/**
 * Counts a sign-in mail about to be sent and returns 0, or returns the seconds until the next one may be asked
 * for and counts nothing. One statement checks and counts, so requests sent together cannot pass together.
 */
export async function reserveSignInMail(db: D1Database, email: string, network: string | null, at: number): Promise<number> {
  const keys = LIMITS.map(({ by }) => (by === "email" ? email : network));
  const reserved = await db.prepare(
    `INSERT INTO otp_sends(email, network, sent_at) SELECT ?, ?, ? WHERE ${NEXT_MAIL} <= ? RETURNING sent_at`,
  ).bind(email, network, at, ...keys, at).first<{ sent_at: number }>();
  if (!reserved) {
    const next = await db.prepare(`SELECT ${NEXT_MAIL} AS next_at`).bind(...keys).first<{ next_at: number }>();
    return Math.max(1, Math.ceil(((next?.next_at ?? at) - at) / 1000));
  }
  await db.prepare("DELETE FROM otp_sends WHERE sent_at <= ?").bind(at - DAY).run();
  return 0;
}

/**
 * The mail counted at `at` could not be sent: it no longer counts for its address, so that an outage does not
 * use up the person's codes. It still counts for the network, which could otherwise ask without end for an
 * address that Cloudflare blocks.
 */
export async function releaseSignInMail(db: D1Database, email: string, at: number): Promise<void> {
  await db.prepare("UPDATE otp_sends SET email = NULL WHERE email = ? AND sent_at = ?").bind(email, at).run();
}

/**
 * The network a visitor's address belongs to: an IPv4 address itself, or the /64 of an IPv6 address, since one
 * device can use every address of its /64. Null when the request names no address.
 */
export function networkOf(ip: string | null): string | null {
  if (!ip) return null;
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head, tail] = ip.toLowerCase().split("::");
  const groups = head ? head.split(":") : [];
  if (tail !== undefined) {
    // "::" stands for the zero groups that bring the address to eight.
    const end = tail ? tail.split(":") : [];
    while (groups.length + end.length < 8) groups.push("0");
    groups.push(...end);
  }
  return `${groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}
