/**
 * Sign-up, double opt-in, preferences and unsubscribe.
 *
 * Every public operation answers the same way whether an address is known or
 * not, so the form cannot be used to find out who is subscribed. Mails to one
 * address are rate-limited (MAIL_COOLDOWN_MS, MAX_CONFIRM_MAILS) so the form
 * cannot be abused to flood a stranger's inbox.
 */
import type { Core } from '@strapi/strapi';
import {
  CONFIRM_TTL_MS, MAIL_COOLDOWN_MS, MAX_CONFIRM_MAILS, type Lang,
} from './config';
import { newConfirmToken, hashToken, verifyManageToken, confirmUrl, preferencesUrl, maskEmail } from './tokens';
import { confirmMail, alreadySubscribedMail } from './templates';
import { createTransport, sendMail, smtpConfigured } from './mailer';

export const SUBSCRIBER_UID = 'api::newsletter-subscriber.newsletter-subscriber';

const q = (strapi: Core.Strapi) => strapi.db.query(SUBSCRIBER_UID as any);

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const email = raw.trim().toLowerCase();
  if (email.length < 6 || email.length > 254) return null;
  if (!/^[^\s@<>()",;:\\[\]]+@[^\s@<>()",;:\\[\]]+\.[a-z]{2,}$/i.test(email)) return null;
  return email;
}

function ms(v: unknown): number {
  if (!v) return 0;
  const t = new Date(v as string).getTime();
  return Number.isFinite(t) ? t : 0;
}

async function deliver(strapi: Core.Strapi, to: string, mail: ReturnType<typeof confirmMail>) {
  if (!smtpConfigured()) {
    strapi.log.warn(`[newsletter] SMTP not configured, mail to ${maskEmail(to)} not sent: ${mail.subject}`);
    return;
  }
  const transport = createTransport();
  try {
    await sendMail(transport, to, mail, { 'Auto-Submitted': 'auto-generated' });
  } finally {
    transport.close();
  }
}

export interface SubscribeInput {
  email: string;
  language: Lang;
  source?: string;
  consentText: string;
  consentVersion: string;
}

export type SubscribeOutcome = 'confirmation-sent' | 'already-mail-sent' | 'cooldown' | 'invalid';

export async function requestSubscription(strapi: Core.Strapi, input: SubscribeInput): Promise<SubscribeOutcome> {
  const email = normalizeEmail(input.email);
  if (!email) return 'invalid';
  const now = Date.now();
  const existing = await q(strapi).findOne({ where: { email } });

  // Confirmed: change nothing (someone else may have typed the address), but
  // tell the owner where the settings are — at most once per cooldown.
  if (existing?.state === 'confirmed') {
    if (now - ms(existing.lastMailAt) < MAIL_COOLDOWN_MS) return 'cooldown';
    await q(strapi).update({ where: { id: existing.id }, data: { lastMailAt: new Date(now) } });
    await deliver(strapi, email, alreadySubscribedMail(existing.language, preferencesUrl(existing.language, existing.documentId)));
    return 'already-mail-sent';
  }

  const consent = {
    language: input.language,
    source: (input.source ?? '').slice(0, 60) || null,
    consentText: input.consentText.slice(0, 2000),
    consentVersion: input.consentVersion.slice(0, 40),
  };

  if (existing && existing.state === 'pending') {
    if (now - ms(existing.lastMailAt) < MAIL_COOLDOWN_MS) return 'cooldown';
    if ((existing.mailCount ?? 0) >= MAX_CONFIRM_MAILS) return 'cooldown';
  }

  const { token, hash } = newConfirmToken();
  let documentId: string;
  if (existing) {
    // pending (resend), unsubscribed or bounced (sign up again)
    const fresh = existing.state !== 'pending';
    await q(strapi).update({
      where: { id: existing.id },
      data: {
        ...consent,
        state: 'pending',
        tokenHash: hash,
        requestedAt: new Date(now),
        lastMailAt: new Date(now),
        mailCount: fresh ? 1 : (existing.mailCount ?? 0) + 1,
        lastError: null,
      },
    });
    documentId = existing.documentId;
  } else {
    const created = await q(strapi).create({
      data: {
        ...consent,
        email,
        state: 'pending',
        tokenHash: hash,
        requestedAt: new Date(now),
        lastMailAt: new Date(now),
        mailCount: 1,
      },
    });
    documentId = created.documentId;
  }

  await deliver(strapi, email, confirmMail(input.language, confirmUrl(input.language, token)));
  strapi.log.info(`[newsletter] confirmation sent (${input.language}, ${consent.source ?? '-'}) doc=${documentId}`);
  return 'confirmation-sent';
}

export type ConfirmOutcome =
  | { result: 'confirmed' | 'already'; language: Lang; preferences: string }
  | { result: 'invalid' | 'expired' };

export async function confirmSubscription(strapi: Core.Strapi, token: unknown): Promise<ConfirmOutcome> {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{40,60}$/.test(token)) return { result: 'invalid' };
  const sub = await q(strapi).findOne({ where: { tokenHash: hashToken(token) } });
  if (!sub) return { result: 'invalid' };
  const preferences = preferencesUrl(sub.language, sub.documentId);
  if (sub.state === 'confirmed') return { result: 'already', language: sub.language, preferences };
  if (sub.state !== 'pending') return { result: 'invalid' };
  if (Date.now() - ms(sub.requestedAt) > CONFIRM_TTL_MS) return { result: 'expired' };

  await q(strapi).update({
    where: { id: sub.id },
    data: { state: 'confirmed', confirmedAt: new Date(), unsubscribedAt: null, mailCount: 0 },
  });
  strapi.log.info(`[newsletter] confirmed (${sub.language}) doc=${sub.documentId}`);
  return { result: 'confirmed', language: sub.language, preferences };
}

async function byManageLink(strapi: Core.Strapi, documentId: unknown, token: unknown) {
  if (!verifyManageToken(documentId as string, token as string)) return null;
  return q(strapi).findOne({ where: { documentId: documentId as string } });
}

export async function getPreferences(strapi: Core.Strapi, documentId: unknown, token: unknown) {
  const sub = await byManageLink(strapi, documentId, token);
  if (!sub) return null;
  return { email: maskEmail(sub.email), language: sub.language as Lang, status: sub.state as string };
}

export async function updateLanguage(strapi: Core.Strapi, documentId: unknown, token: unknown, language: Lang) {
  const sub = await byManageLink(strapi, documentId, token);
  if (!sub) return null;
  if (sub.state === 'confirmed' && sub.language !== language) {
    await q(strapi).update({ where: { id: sub.id }, data: { language } });
  }
  return { email: maskEmail(sub.email), language: sub.state === 'confirmed' ? language : sub.language, status: sub.state };
}

export async function unsubscribe(strapi: Core.Strapi, documentId: unknown, token: unknown) {
  const sub = await byManageLink(strapi, documentId, token);
  if (!sub) return null;
  if (sub.state === 'confirmed' || sub.state === 'pending') {
    await q(strapi).update({
      where: { id: sub.id },
      data: { state: 'unsubscribed', unsubscribedAt: new Date(), tokenHash: null },
    });
    strapi.log.info(`[newsletter] unsubscribed doc=${sub.documentId}`);
  }
  return { email: maskEmail(sub.email), language: sub.language as Lang, status: 'unsubscribed' };
}

/** Daily: drop sign-ups that were never confirmed; earlier unsubscribers fall back to "unsubscribed". */
export async function cleanupPending(strapi: Core.Strapi): Promise<number> {
  const cutoff = new Date(Date.now() - CONFIRM_TTL_MS);
  const stale = await q(strapi).findMany({
    where: { state: 'pending', requestedAt: { $lt: cutoff } },
    select: ['id', 'unsubscribedAt', 'confirmedAt'],
  });
  for (const s of stale) {
    if (s.unsubscribedAt || s.confirmedAt) {
      await q(strapi).update({ where: { id: s.id }, data: { state: 'unsubscribed', tokenHash: null, mailCount: 0 } });
    } else {
      await q(strapi).delete({ where: { id: s.id } });
    }
  }
  if (stale.length) strapi.log.info(`[newsletter] cleaned up ${stale.length} unconfirmed sign-up(s)`);
  return stale.length;
}
