import { env } from "../../config/env.js";
import { sendEmail } from "../../lib/mailer.js";
import type { InvitePurpose } from "../../db/schema.js";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);

export function linkFor(purpose: InvitePurpose, token: string): string {
  return `${env.APP_URL}/${purpose === "invite" ? "accept-invite" : "reset-password"}/${token}`;
}

function render(purpose: InvitePurpose, name: string, url: string, expiresAt: Date) {
  const minutes = Math.max(1, Math.round((expiresAt.getTime() - Date.now()) / 60_000));
  const lifetime = minutes < 120 ? `${minutes} دقيقة` : `${Math.round(minutes / 60)} ساعة`;
  const isInvite = purpose === "invite";
  const subject = isInvite ? "دعوة للانضمام إلى تولينا روز" : "إعادة تعيين كلمة المرور - تولينا روز";
  const intro = isInvite
    ? "تمت دعوتك للانضمام إلى نظام حجوزات تولينا روز. اضغط على الزر التالي لاختيار كلمة المرور وتفعيل حسابك."
    : "وصلنا طلب لإعادة تعيين كلمة مرور حسابك. اضغط على الزر التالي لاختيار كلمة مرور جديدة.";
  const action = isInvite ? "تفعيل الحساب" : "تعيين كلمة المرور";
  const footer = `ينتهي هذا الرابط خلال ${lifetime} ويعمل لمرة واحدة فقط.${isInvite ? "" : " إذا لم تطلب ذلك فتجاهل هذه الرسالة."}`;

  const text = `مرحبًا ${name}،\n\n${intro}\n\n${url}\n\n${footer}`;
  const html = `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#1f1f1f;line-height:1.7">
<h2 style="margin:0 0 12px">${escapeHtml(subject)}</h2>
<p>مرحبًا ${escapeHtml(name)}،</p>
<p>${intro}</p>
<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="background:#9d3a5b;color:#fff;text-decoration:none;padding:12px 24px;border-radius:10px;display:inline-block">${action}</a></p>
<p style="font-size:13px;color:#666">إذا لم يعمل الزر، انسخ الرابط التالي إلى المتصفح:<br><span dir="ltr" style="word-break:break-all">${escapeHtml(url)}</span></p>
<p style="font-size:13px;color:#666">${footer}</p>
</div>`;
  return { subject, text, html };
}

/** Emails a single-use link; resolves to whether the message was actually handed to a mail server. */
export async function sendInviteEmail(params: {
  purpose: InvitePurpose;
  to: string;
  name: string;
  token: string;
  expiresAt: Date;
}): Promise<boolean> {
  const message = render(params.purpose, params.name, linkFor(params.purpose, params.token), params.expiresAt);
  return sendEmail({ to: params.to, ...message });
}
