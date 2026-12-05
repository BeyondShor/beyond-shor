import nodemailer, { type Transporter } from 'nodemailer';
import { fromAddress } from './config';
import type { Mail } from './templates';

export function smtpConfigured(): boolean {
  return Boolean(process.env.NEWSLETTER_SMTP_HOST);
}

/** One transporter per sending run (pooled, a single connection: Hostinger counts connections). */
export function createTransport(pool = false): Transporter {
  const host = process.env.NEWSLETTER_SMTP_HOST;
  if (!host) throw new Error('NEWSLETTER_SMTP_HOST is not set');
  const port = Number(process.env.NEWSLETTER_SMTP_PORT ?? '465');
  const user = process.env.NEWSLETTER_SMTP_USER;
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    // cbom: tls:newsletter-smtp
    requireTLS: port !== 465 && host !== 'localhost' && host !== '127.0.0.1',
    auth: user ? { user, pass: process.env.NEWSLETTER_SMTP_PASS } : undefined,
    ...(pool ? { pool: true, maxConnections: 1, maxMessages: 100 } : {}),
  });
}

export async function sendMail(
  transport: Transporter,
  to: string,
  mail: Mail,
  headers: Record<string, string> = {},
): Promise<void> {
  await transport.sendMail({
    from: fromAddress(),
    to,
    replyTo: process.env.NEWSLETTER_REPLY_TO || undefined,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    headers,
  });
}

/**
 * True if the server rejected this recipient (5xx on RCPT/DATA): the address
 * is marked as bounced. Everything else (auth, connection, 4xx) pauses the run.
 */
export function isPermanentRecipientError(err: any): boolean {
  const code = Number(err?.responseCode);
  return code >= 500 && code < 600 && (err?.code === 'EENVELOPE' || err?.command === 'RCPT TO' || err?.command === 'DATA');
}
