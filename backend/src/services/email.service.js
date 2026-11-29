import nodemailer from "nodemailer";
import { env } from "../config/environment.js";
import { AppError } from "../utils/app-error.js";

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

function createTransport() {
  if (!env.smtpConfigured) throw new AppError(503, "EMAIL_NOT_CONFIGURED", "Email delivery is not configured on this server.");
  return nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: { user: env.smtpUser, pass: env.smtpPass },
  });
}

function template({ name, otp, purpose }) {
  const labels = {
    EMAIL_VERIFICATION: "Verify your email",
    LOGIN: "Your sign-in code",
    PASSWORD_RESET: "Reset your password",
  };
  const title = labels[purpose];
  const safeName = escapeHtml(name || "there");
  const code = escapeHtml(otp);
  const text = `Hi ${name || "there"},\n\nYour ${title.toLowerCase()} code is ${otp}. It expires in ${env.otpExpiryMinutes} minutes. If you did not request this code, you can ignore this email.`;
  const html = `<!doctype html><html><body style="margin:0;background:#070910;color:#f3f5ff;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 12px;background:#070910"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#0e1424;border:1px solid #27314a;border-radius:16px"><tr><td style="padding:32px"><p style="margin:0 0 24px;color:#59e1ee;font-size:13px;font-weight:bold;letter-spacing:2px">FULNESSLABS PORTFOLIO AI</p><h1 style="font-size:24px;margin:0 0 16px">${title}</h1><p style="color:#c4cadd;line-height:1.6">Hi ${safeName}, use this one-time code to continue:</p><div style="margin:24px 0;padding:18px;text-align:center;background:#151e34;border:1px solid #35466d;border-radius:12px;color:#fff;font-size:32px;letter-spacing:10px;font-weight:bold">${code}</div><p style="color:#a4acc0;line-height:1.6">This code expires in ${env.otpExpiryMinutes} minutes. FULNESSLABS will never ask you to share your code. If you did not request it, ignore this email and secure your account.</p></td></tr></table></td></tr></table></body></html>`;
  return { subject: `${title} — FULNESSLABS Portfolio AI`, text, html };
}

async function sendOtp({ email, name, otp, purpose }) {
  const message = template({ name, otp, purpose });
  try {
    await createTransport().sendMail({ from: env.smtpFrom, to: email, ...message });
  } catch (cause) {
    throw new AppError(503, "EMAIL_DELIVERY_FAILED", "Email delivery is currently unavailable. Please try again later.", { cause });
  }
}

export const emailService = {
  sendVerificationOTP({ email, name, otp }) { return sendOtp({ email, name, otp, purpose: "EMAIL_VERIFICATION" }); },
  sendLoginOTP({ email, name, otp }) { return sendOtp({ email, name, otp, purpose: "LOGIN" }); },
  sendPasswordResetOTP({ email, name, otp }) { return sendOtp({ email, name, otp, purpose: "PASSWORD_RESET" }); },
  async sendPasswordChangedNotification({ email, name }) {
    const safeName = escapeHtml(name || "there");
    try {
      await createTransport().sendMail({
        from: env.smtpFrom,
        to: email,
        subject: "Password changed — FULNESSLABS Portfolio AI",
        text: `Hi ${name || "there"}, your password was changed. If this was not you, contact support immediately.`,
        html: `<div style="max-width:560px;margin:32px auto;padding:32px;background:#0e1424;color:#f3f5ff;border-radius:16px;font-family:Arial,sans-serif"><p style="color:#59e1ee;font-weight:bold">FULNESSLABS PORTFOLIO AI</p><h1>Password changed</h1><p>Hi ${safeName}, your password was changed. If this was not you, contact support immediately.</p></div>`,
      });
      return true;
    } catch {
      return false;
    }
  },
  async verifySmtp() {
    try { await createTransport().verify(); return true; }
    catch { return false; }
  },
};
