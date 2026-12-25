import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }

  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });
  return transporter;
};

/**
 * Sends transactional email via SMTP when configured.
 * In development (when SMTP is not configured), logs the action URL to console
 * so verification, reset, and staff invitation workflows can be tested locally.
 */
export const sendEmail = async ({ to, subject, text, html, devActionUrl = null }) => {
  const mailer = getTransporter();

  if (!mailer) {
    if (env.NODE_ENV !== 'production') {
      console.log(`\n[email:dev] To: ${to} | Subject: ${subject}`);
      if (devActionUrl) console.log(`[email:dev] Action URL: ${devActionUrl}`);
      console.log(`[email:dev] Body: ${text}\n`);
    } else {
      console.warn(`[email] SMTP not configured; skipped sending "${subject}"`);
    }
    return { delivered: false, devLogged: env.NODE_ENV !== 'production' };
  }

  const info = await mailer.sendMail({
    from: env.EMAIL_FROM,
    to,
    subject,
    text,
    html: html || undefined,
  });

  if (env.NODE_ENV !== 'production') {
    console.log(`[email:smtp] Delivered "${subject}" to ${to} (id=${info.messageId})`);
  }

  return { delivered: true, devLogged: false, messageId: info.messageId };
};
