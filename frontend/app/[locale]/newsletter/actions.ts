'use server';

import { headers } from 'next/headers';
import { generateMathChallenge, validateMathChallenge, createRateLimiter } from '@/lib/spam';
import {
  requestSubscription, confirmSubscription, setLanguage, unsubscribe, plausibleManageLink,
  isNewsletterLang, NEWSLETTER_CONSENT_VERSION, NEWSLETTER_SOURCES,
  type NewsletterSource, type ConfirmResult, type Preferences,
} from '@/lib/newsletter';

type Msgs = { newsletter: Record<string, string> };

async function messages(rawLocale: unknown): Promise<{ locale: 'de' | 'en'; n: Record<string, string> }> {
  const locale = rawLocale === 'en' ? 'en' : 'de';
  const msgs = (await import(`../../../messages/${locale}.json`)).default as Msgs;
  return { locale, n: msgs.newsletter };
}

// 5 sign-up attempts per IP per hour (on top of the per-address limits in Strapi).
const signupLimit = createRateLimiter(5, 60 * 60 * 1000);
// Confirm/preference actions: generous, only against hammering.
const linkLimit = createRateLimiter(30, 60 * 60 * 1000);

async function clientIp(): Promise<string> {
  // Only trustworthy behind the nginx reverse proxy (see contact form).
  const h = await headers();
  return h.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
}

// ─── Sign-up ──────────────────────────────────────────────────────────────────

/**
 * Fresh math challenge for the sign-up form. The form sits on statically
 * generated pages (articles, home), so the challenge cannot be baked into the
 * HTML; the form asks for one when it scrolls into view.
 */
export async function getNewsletterChallenge(): Promise<{ question: string; token: string; issuedAt: number }> {
  return generateMathChallenge();
}

export interface NewsletterFormState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  field?: 'email' | 'captcha' | 'consent';
  /** Set when the challenge must be reloaded (wrong answer, expired). */
  refreshChallenge?: boolean;
}

export async function subscribeNewsletter(_prev: NewsletterFormState, formData: FormData): Promise<NewsletterFormState> {
  const { locale: pageLocale, n } = await messages(formData.get('_locale'));

  if (formData.get('website')) return { status: 'error', message: n.errorSpam };

  const issuedAt = Number(formData.get('_t') ?? 0);
  if (!issuedAt || Date.now() - issuedAt < 3_000) return { status: 'error', message: n.errorTiming };

  const answer = String(formData.get('_a') ?? '').trim();
  const token = String(formData.get('_c') ?? '');
  if (!validateMathChallenge(answer, token)) {
    return { status: 'error', message: n.errorCaptcha, field: 'captcha', refreshChallenge: true };
  }

  if (!signupLimit(await clientIp())) return { status: 'error', message: n.errorRateLimit };

  const email = String(formData.get('email') ?? '').trim();
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { status: 'error', message: n.errorEmail, field: 'email' };
  }
  if (formData.get('consent') !== 'on') return { status: 'error', message: n.errorConsent, field: 'consent' };

  const language = formData.get('language');
  const rawSource = String(formData.get('_source') ?? '');
  const source: NewsletterSource = (NEWSLETTER_SOURCES as readonly string[]).includes(rawSource)
    ? (rawSource as NewsletterSource)
    : 'archive';

  try {
    const res = await requestSubscription({
      email,
      language: isNewsletterLang(language) ? language : pageLocale,
      source,
      // Exactly the wording the visitor saw next to the checkbox.
      consentText: `${n.consentPrefix} ${n.consentLink} ${n.consentSuffix}`,
      consentVersion: `${NEWSLETTER_CONSENT_VERSION}-${pageLocale}`,
    });
    if (!res.ok) return { status: 'error', message: n.errorEmail, field: 'email' };
    // Same answer for new, pending and already confirmed addresses.
    return { status: 'success', message: n.success };
  } catch (err) {
    console.error('[newsletter] subscribe failed:', err);
    return { status: 'error', message: n.errorSend, refreshChallenge: true };
  }
}

// ─── Double opt-in ────────────────────────────────────────────────────────────

export interface ConfirmState {
  status: 'idle' | 'done' | 'error';
  result?: ConfirmResult['result'];
}

export async function confirmNewsletter(_prev: ConfirmState, formData: FormData): Promise<ConfirmState> {
  if (!linkLimit(await clientIp())) return { status: 'error' };
  const token = String(formData.get('t') ?? '');
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return { status: 'done', result: 'invalid' };
  try {
    const res = await confirmSubscription(token);
    return { status: 'done', result: res.result };
  } catch (err) {
    console.error('[newsletter] confirm failed:', err);
    return { status: 'error' };
  }
}

// ─── Preferences ──────────────────────────────────────────────────────────────

export interface PreferencesState {
  status: 'idle' | 'saved' | 'unsubscribed' | 'error' | 'invalid';
  prefs?: Preferences;
}

export async function savePreferences(_prev: PreferencesState, formData: FormData): Promise<PreferencesState> {
  if (!linkLimit(await clientIp())) return { status: 'error' };
  const id = formData.get('id');
  const t = formData.get('t');
  if (!plausibleManageLink(id, t)) return { status: 'invalid' };
  try {
    if (formData.get('intent') === 'unsubscribe') {
      const prefs = await unsubscribe(id, t as string);
      return prefs ? { status: 'unsubscribed', prefs } : { status: 'invalid' };
    }
    const language = formData.get('language');
    if (!isNewsletterLang(language)) return { status: 'error' };
    const prefs = await setLanguage(id, t as string, language);
    return prefs ? { status: 'saved', prefs } : { status: 'invalid' };
  } catch (err) {
    console.error('[newsletter] preferences failed:', err);
    return { status: 'error' };
  }
}
