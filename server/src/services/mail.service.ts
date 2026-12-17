import nodemailer from 'nodemailer';
import { env } from '../config/env';

export async function sendPasswordResetEmail(to: string, resetUrl: string) {
  if (env.smtpHost) {
    const transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
    });
    await transporter.sendMail({
      from: env.mailFrom,
      to,
      subject: 'Reset your 3D Studio password',
      text: `Open this link to reset your password:\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
    });
    return;
  }

  // Dev/local preview transporter: log the link (never the raw token in real emails).
  console.info(`[dev mail] Password reset for ${to}: ${resetUrl}`);
}
