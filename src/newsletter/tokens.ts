import crypto from 'node:crypto';
import { newsletterSecret, siteUrl, PATHS, type Lang } from './config';

/** Random one-time token for the double-opt-in link (only its hash is stored). */
export function newConfirmToken(): { token: string; hash: string } {
  // cbom: newsletter-confirm-token
  const token = crypto.randomBytes(32).toString('base64url');
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  // cbom: sha-256:newsletter-confirm-token
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

/**
 * Stateless token for a subscriber's preference and unsubscribe links:
 * HMAC-SHA256 over the documentId, truncated to 128 bit. Rotating
 * NEWSLETTER_SECRET invalidates all links in mails already sent.
 */
export function manageToken(documentId: string): string {
  // cbom: hmac-sha256:newsletter-links
  return crypto
    .createHmac('sha256', newsletterSecret())
    .update(`manage:${documentId}`, 'utf8')
    .digest('hex')
    .slice(0, 32);
}

export function verifyManageToken(documentId: string, token: string): boolean {
  if (typeof documentId !== 'string' || typeof token !== 'string') return false;
  if (!/^[a-z0-9]{10,40}$/i.test(documentId) || !/^[0-9a-f]{32}$/.test(token)) return false;
  const expected = Buffer.from(manageToken(documentId), 'hex');
  const given = Buffer.from(token, 'hex');
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

export function confirmUrl(lang: Lang, token: string): string {
  return `${siteUrl()}${PATHS[lang].confirm}?t=${encodeURIComponent(token)}`;
}

export function preferencesUrl(lang: Lang, documentId: string): string {
  return `${siteUrl()}${PATHS[lang].preferences}?id=${documentId}&t=${manageToken(documentId)}`;
}

/** RFC 8058 one-click endpoint (POST only; a GET lands on the preference page). */
export function oneClickUnsubscribeUrl(documentId: string): string {
  return `${siteUrl()}/api/newsletter/unsubscribe?id=${documentId}&t=${manageToken(documentId)}`;
}

/** m***@example.org — shown on the preference page in case the link was forwarded. */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  return `${local.slice(0, 1)}***@${domain}`;
}
