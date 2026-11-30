/**
 * The layout the product's mails share, after the mail bodies of the Emails artboard: a white card
 * at most 560px wide on the light gray page, with the wordmark first and every block 20px below
 * the one before. Mail clients need tables and inline styles, so the kit's values are written
 * out here; the text sizes, weights, tracking and colours are the kit's.
 */

/**
 * The kit's one typeface, then the system faces of clients that cannot load it. Set on every
 * element that holds text, because some clients do not pass the font into nested tables.
 */
export const MAIL_FONT = "font-family:'Be Vietnam Pro',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";

/** The kit's colours, as solid values (the tonal track over white renders as #F2F2F2). */
export const MAIL_COLOR = {
  page: "#f5f5f7",
  surface: "#ffffff",
  ink: "#1d1d1f",
  ink3: "#68686d",
  track: "#f2f2f2",
  accent: "#0071e3",
  accentText: "#0066cc",
  tally: "#ff3b30",
  studio: "#000000",
  studioInk: "#f5f5f7",
  studioInk2: "#c7c7cc",
} as const;

/** The kit's caption: 13px, gray. */
export const MAIL_CAPTION_STYLE = `${MAIL_FONT}font-size:13px;line-height:1.45;color:${MAIL_COLOR.ink3};`;

const FONT_LINK = "https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap";

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  })[character]!);
}

/** The wordmark: the red tally and "30speaks.app", 17px bold. */
function brandRow(): string {
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>`
    + `<td style="width:8px;padding:0 8px 0 0;vertical-align:middle;"><span style="display:block;width:8px;height:8px;border-radius:50%;background-color:${MAIL_COLOR.tally};font-size:0;line-height:0;">&nbsp;</span></td>`
    + `<td style="padding:0;vertical-align:middle;${MAIL_FONT}font-size:17px;line-height:17px;font-weight:700;letter-spacing:-0.34px;color:${MAIL_COLOR.ink};white-space:nowrap;">30speaks.app</td>`
    + `</tr></table>`;
}

/**
 * A complete mail document. `blocks` are HTML fragments, already escaped, shown in order under
 * the wordmark; `title` is the subject.
 */
export function mailDocument({ title, blocks }: { title: string; blocks: readonly string[] }): string {
  const rows = [brandRow(), ...blocks]
    .map((block, index) => `<tr><td style="padding:${index === 0 ? 0 : 20}px 0 0;">${block}</td></tr>`)
    .join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(title)}</title>
<link href="${escapeHtml(FONT_LINK)}" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background-color:${MAIL_COLOR.page};">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:${MAIL_COLOR.page};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:${MAIL_COLOR.surface};border-radius:28px;">
<tr><td style="padding:24px;text-align:left;${MAIL_FONT}font-size:16px;line-height:1.5;color:${MAIL_COLOR.ink};-webkit-font-smoothing:antialiased;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
${rows}
</table>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
