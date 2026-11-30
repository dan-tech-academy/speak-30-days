import { MAIL_CAPTION_STYLE, MAIL_COLOR, MAIL_FONT, mailDocument } from "./mail-layout";

export type SignInEmail = { subject: string; text: string; html: string };

/** "481 902": the six digits in two groups of three, as the Emails artboard writes the code. */
export function formatSignInCode(code: string): string {
  if (!/^\d{6}$/.test(code)) throw new RangeError("A sign-in code has six digits");
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

/**
 * The sign-in mail, as the Emails artboard draws it: the subject "481 902 is your 30speaks.app
 * sign-in code"; the wordmark, "Your sign-in code", the code, "Valid for 10 minutes." and
 * "Didn't ask for it? Ignore this email."
 */
export function buildSignInEmail(code: string): SignInEmail {
  const shown = formatSignInCode(code);
  const subject = `${shown} is your 30speaks.app sign-in code`;
  const text = [
    "30speaks.app",
    "Your sign-in code",
    shown,
    "Valid for 10 minutes.",
    "Didn't ask for it? Ignore this email.",
  ].join("\n\n");
  const html = mailDocument({
    title: subject,
    blocks: [
      `<p style="margin:0;${MAIL_FONT}font-size:27px;line-height:31px;font-weight:700;letter-spacing:-0.648px;color:${MAIL_COLOR.ink};">Your sign-in code</p>`,
      `<p style="margin:0;padding:30px 16px;border-radius:20px;background-color:${MAIL_COLOR.track};${MAIL_FONT}font-size:42px;line-height:42px;font-weight:700;letter-spacing:0.84px;color:${MAIL_COLOR.ink};text-align:center;font-variant-numeric:tabular-nums;">${shown}</p>`,
      `<p style="margin:0;${MAIL_FONT}font-size:16px;line-height:24px;color:${MAIL_COLOR.ink};">Valid for 10 minutes.</p>`,
      `<p style="margin:0;${MAIL_CAPTION_STYLE}">Didn't ask for it? Ignore this email.</p>`,
    ],
  });
  return { subject, text, html };
}
