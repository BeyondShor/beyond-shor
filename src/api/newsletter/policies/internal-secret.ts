/**
 * Guards the internal newsletter routes: only the Next.js server (and the
 * cockpit, running on the same VPS) know NEWSLETTER_INTERNAL_SECRET.
 * The Strapi API is not reachable from outside anyway (nginx); this is the
 * second lock.
 */
import crypto from 'node:crypto';

export default (policyContext: any) => {
  const expected = process.env.NEWSLETTER_INTERNAL_SECRET ?? '';
  const given = String(policyContext.request?.header?.['x-newsletter-secret'] ?? '');
  if (expected.length < 32 || given.length !== expected.length) return false;
  // cbom: newsletter-internal-secret
  return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
};
