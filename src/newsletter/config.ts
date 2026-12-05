/**
 * Newsletter configuration, read from the Strapi .env at call time.
 *
 * NEWSLETTER_SMTP_HOST / _PORT / _USER / _PASS   SMTP login of newsletter@beyond-shor.eu
 * NEWSLETTER_FROM          "Beyond Shor <newsletter@beyond-shor.eu>"
 * NEWSLETTER_REPLY_TO      optional; replies go to NEWSLETTER_FROM otherwise
 * NEWSLETTER_TEST_TO       receives a test copy whenever a language version is published
 * NEWSLETTER_SITE_URL      public site, e.g. https://beyond-shor.eu (links in mails)
 * NEWSLETTER_SECRET        HMAC key for the per-subscriber preference/unsubscribe links
 * NEWSLETTER_INTERNAL_SECRET  shared with the Next.js server; guards /api/newsletter/*
 * NEWSLETTER_RATE_PER_MINUTE  sending throttle (default 20, i.e. 1,200 mails per hour)
 * NEWSLETTER_SMTP_NAME     host name for EHLO (default: domain of NEWSLETTER_FROM)
 */

export type Lang = 'de' | 'en';
export const LANGS: Lang[] = ['de', 'en'];

export function isLang(v: unknown): v is Lang {
  return v === 'de' || v === 'en';
}

export function siteUrl(): string {
  return (process.env.NEWSLETTER_SITE_URL ?? process.env.FRONTEND_URL ?? 'https://beyond-shor.eu').replace(/\/+$/, '');
}

export function newsletterSecret(): string {
  const s = process.env.NEWSLETTER_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('NEWSLETTER_SECRET must be set (at least 32 characters)');
    }
    return 'dev-newsletter-secret-change-me-in-production';
  }
  return s;
}

export function ratePerMinute(): number {
  const n = Number(process.env.NEWSLETTER_RATE_PER_MINUTE ?? '20');
  return Number.isFinite(n) && n > 0 ? Math.min(n, 600) : 20;
}

export function fromAddress(): string {
  return process.env.NEWSLETTER_FROM ?? 'Beyond Shor <newsletter@beyond-shor.eu>';
}

/** How long a confirmation link stays valid, and how long unconfirmed sign-ups are kept. */
export const CONFIRM_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Minimum gap between two mails (confirmation or "already subscribed") to the same address. */
export const MAIL_COOLDOWN_MS = 60 * 60 * 1000;
/** At most this many confirmation mails per pending sign-up. */
export const MAX_CONFIRM_MAILS = 3;
/** An issue whose sendAt lies further back than this is not sent automatically. */
export const STALE_SEND_MS = 3 * 24 * 60 * 60 * 1000;

// Localised paths on the Next.js site (see frontend/i18n/routing.ts).
export const PATHS: Record<Lang, { confirm: string; preferences: string; imprint: string; privacy: string }> = {
  de: {
    confirm: '/de/newsletter/bestaetigen',
    preferences: '/de/newsletter/einstellungen',
    imprint: '/de/impressum',
    privacy: '/de/datenschutz',
  },
  en: {
    confirm: '/en/newsletter/confirm',
    preferences: '/en/newsletter/preferences',
    imprint: '/en/imprint',
    privacy: '/en/privacy-policy',
  },
};
