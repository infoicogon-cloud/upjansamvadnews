import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;
// Email is on only when the SMTP host and login are complete; otherwise emails are written to the server log.
if (env.SMTP_HOST && (!env.SMTP_USER || env.SMTP_PASS)) {
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
}

export const emailEnabled = () => Boolean(transporter);

function layout(title, body) {
  return `<!doctype html><html><body style="margin:0;background:#f3f3f3;font-family:Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
  <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;overflow:hidden">
  <tr><td style="background:#bb0000;padding:16px 24px;color:#fff;font-size:20px;font-weight:bold">UP Jansamvad News</td></tr>
  <tr><td style="height:4px;background:#fdc800"></td></tr>
  <tr><td style="padding:24px;color:#222;font-size:15px;line-height:1.6"><h2 style="margin:0 0 12px;font-size:18px">${title}</h2>${body}</td></tr>
  <tr><td style="padding:16px 24px;color:#777;font-size:12px;border-top:1px solid #eee">${env.SITE_URL}</td></tr>
  </table></td></tr></table></body></html>`;
}

export const button = (href, label) =>
  `<p><a href="${href}" style="display:inline-block;background:#bb0000;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold">${label}</a></p><p style="font-size:12px;color:#777">Or open this link: ${href}</p>`;

export async function sendMail({ to, subject, title, html }) {
  if (!to) return;
  const full = layout(title || subject, html);
  if (!transporter) {
    console.log(`\n[mail:dev] SMTP not configured - email not sent.\n  To: ${to}\n  Subject: ${subject}\n  Body: ${html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}\n`);
    return;
  }
  try {
    await transporter.sendMail({ from: env.MAIL_FROM, to, subject, html: full });
  } catch (e) {
    console.error('[mail] Failed to send email:', e.message);
  }
}
