export type ReminderEmailKind = "daily" | "streak_risk";

export function buildReminderEmail({
  locale,
  kind,
  dayNumber,
  dayTitle,
  streak,
  appUrl,
  unsubscribeUrl,
}: {
  locale: "vi" | "en";
  kind: ReminderEmailKind;
  dayNumber: number;
  dayTitle: string;
  streak: number;
  appUrl: string;
  unsubscribeUrl: string;
}): { subject: string; text: string; html: string } {
  const baseUrl = appUrl.replace(/\/+$/, "");
  const ctaUrl = `${baseUrl}/day/${dayNumber}`;
  const copy = locale === "vi"
    ? {
        subject: kind === "daily"
          ? `Ngày ${dayNumber}: ${dayTitle} — 90 giây hôm nay nhé`
          : `Đừng để mất chuỗi ${streak} ngày 🔥`,
        message: kind === "daily"
          ? `Ngày ${dayNumber}: ${dayTitle} đã sẵn sàng. Dành 90 giây hôm nay để tiếp tục lộ trình.`
          : `Ngày ${dayNumber}: ${dayTitle}. Bạn đang có chuỗi ${streak} ngày. Luyện tập hôm nay để giữ nhịp.`,
        cta: "Bắt đầu luyện tập",
        footer: "Đổi giờ nhắc trong trang Tài khoản.",
        unsubscribe: "Tắt email nhắc tập",
      }
    : {
        subject: kind === "daily"
          ? `Day ${dayNumber}: ${dayTitle} — your 90 seconds today`
          : `Keep your ${streak}-day streak alive 🔥`,
        message: kind === "daily"
          ? `Day ${dayNumber}: ${dayTitle} is ready. Spend 90 seconds today to keep your plan moving.`
          : `Day ${dayNumber}: ${dayTitle}. You have a ${streak}-day streak. Practice today to keep it going.`,
        cta: "Start practicing",
        footer: "Change the reminder time on your account page.",
        unsubscribe: "Turn off practice reminders",
      };
  const text = [
    copy.message,
    `${copy.cta}: ${ctaUrl}`,
    copy.footer,
    `${copy.unsubscribe}: ${unsubscribeUrl}`,
  ].join("\n\n");
  const html = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f5f7f2;font-family:Arial,sans-serif;color:#17231f;">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;">
      <tr><td style="padding:32px;">
        <h1 style="margin:0 0 16px;color:#26774b;font-size:24px;line-height:1.3;">Speak 30 Days</h1>
        <p style="margin:0 0 24px;font-size:16px;line-height:1.6;">${escapeHtml(copy.message)}</p>
        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
          <tr><td align="center" bgcolor="#26774b" style="border-radius:10px;">
            <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:14px 22px;color:#ffffff;text-decoration:none;font-weight:bold;">${escapeHtml(copy.cta)}</a>
          </td></tr>
        </table>
        <p style="margin:28px 0 8px;color:#526257;font-size:13px;line-height:1.5;">${escapeHtml(copy.footer)}</p>
        <p style="margin:0;color:#526257;font-size:13px;line-height:1.5;"><a href="${escapeHtml(unsubscribeUrl)}" style="color:#26774b;">${escapeHtml(copy.unsubscribe)}</a></p>
      </td></tr>
    </table>
  </td></tr>
</table>`;

  return { subject: copy.subject, text, html };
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
