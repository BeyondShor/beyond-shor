/**
 * Newsletter: server-side calls to Strapi.
 *
 * - Sign-up, confirmation, preferences and unsubscribe go to Strapi's internal
 *   routes (/api/newsletter/*), guarded by NEWSLETTER_INTERNAL_SECRET.
 * - The public archive reads published issues through the normal REST API
 *   and only shows issues whose sendAt has passed, so the website never shows
 *   an issue before it reached the inbox.
 *
 * Server-only: never import from a client component.
 */
import type { StrapiListResponse } from './types';

const STRAPI_URL = process.env.STRAPI_URL ?? 'http://localhost:1337';
const STRAPI_API_TOKEN = process.env.STRAPI_API_TOKEN;

export type NewsletterLang = 'de' | 'en';
export const isNewsletterLang = (v: unknown): v is NewsletterLang => v === 'de' || v === 'en';

/** Bump when the consent wording in messages/*.json (newsletter.consent*) changes. */
export const NEWSLETTER_CONSENT_VERSION = '2026-12-05';

/** Where a sign-up came from, stored with the subscriber (no tracking beyond that). */
export const NEWSLETTER_SOURCES = ['home', 'article', 'lagebild', 'playground', 'archive'] as const;
export type NewsletterSource = (typeof NEWSLETTER_SOURCES)[number];

export const EDITION_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

// ─── Internal routes ──────────────────────────────────────────────────────────

async function internal<T>(path: string, body: Record<string, unknown>): Promise<{ status: number; data: T | null }> {
  const secret = process.env.NEWSLETTER_INTERNAL_SECRET;
  if (!secret) throw new Error('NEWSLETTER_INTERNAL_SECRET is not set');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(`${STRAPI_URL}/api/newsletter/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Newsletter-Secret': secret },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => null)) as T | null;
    return { status: res.status, data };
  } finally {
    clearTimeout(timeout);
  }
}

export interface SubscribeRequest {
  email: string;
  language: NewsletterLang;
  source: NewsletterSource;
  consentText: string;
  consentVersion: string;
}

export async function requestSubscription(req: SubscribeRequest): Promise<{ ok: boolean; outcome: string }> {
  const { status, data } = await internal<{ ok: boolean; outcome: string }>('subscribe', { ...req });
  if (status !== 200 || !data) throw new Error(`newsletter/subscribe: HTTP ${status}`);
  return data;
}

export type ConfirmResult =
  | { result: 'confirmed' | 'already'; language: NewsletterLang; preferences: string }
  | { result: 'invalid' | 'expired' };

export async function confirmSubscription(token: string): Promise<ConfirmResult> {
  const { status, data } = await internal<ConfirmResult>('confirm', { token });
  if (status !== 200 || !data) throw new Error(`newsletter/confirm: HTTP ${status}`);
  return data;
}

export interface Preferences {
  email: string;      // masked
  language: NewsletterLang;
  status: 'pending' | 'confirmed' | 'unsubscribed' | 'bounced';
}

async function prefsCall(path: string, body: Record<string, unknown>): Promise<Preferences | null> {
  const { status, data } = await internal<Preferences>(path, body);
  if (status === 404) return null;
  if (status !== 200 || !data) throw new Error(`newsletter/${path}: HTTP ${status}`);
  return data;
}

export const getPreferences = (id: string, t: string) => prefsCall('preferences', { id, t });
export const setLanguage = (id: string, t: string, language: NewsletterLang) =>
  prefsCall('preferences/language', { id, t, language });
export const unsubscribe = (id: string, t: string) => prefsCall('unsubscribe', { id, t });

/** Cheap shape check before anything is sent to Strapi. */
export function plausibleManageLink(id: unknown, t: unknown): id is string {
  return typeof id === 'string' && /^[a-z0-9]{10,40}$/i.test(id) && typeof t === 'string' && /^[0-9a-f]{32}$/.test(t);
}

// ─── Public archive ───────────────────────────────────────────────────────────

export interface NewsletterIssue {
  id: number;
  documentId: string;
  locale: string;
  edition: string;
  subject: string;
  preheader: string | null;
  body: string;
  sendAt: string | null;
  pqcSignature: string | null;
}

async function strapiGet<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`${STRAPI_URL}/api/${path}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.append(k, v));
  const headers: HeadersInit = { 'Content-Type': 'application/json' };
  if (STRAPI_API_TOKEN) headers.Authorization = `Bearer ${STRAPI_API_TOKEN}`;
  const res = await fetch(url.toString(), {
    headers,
    next: { revalidate: process.env.NODE_ENV === 'development' ? 0 : 60 },
  });
  if (!res.ok) throw new Error(`Strapi API error ${res.status} on /${path}`);
  return res.json() as Promise<T>;
}

const isOut = (issue: NewsletterIssue, now = Date.now()) =>
  Boolean(issue.sendAt) && new Date(issue.sendAt as string).getTime() <= now;

/** Issues that have been sent, newest first (without body). */
export async function getSentIssues(locale: string): Promise<NewsletterIssue[]> {
  try {
    const res = await strapiGet<StrapiListResponse<NewsletterIssue>>('newsletter-issues', {
      'fields[0]': 'edition',
      'fields[1]': 'subject',
      'fields[2]': 'preheader',
      'fields[3]': 'sendAt',
      'filters[sendAt][$notNull]': 'true',
      'sort[0]': 'edition:desc',
      'pagination[pageSize]': '100',
      locale,
    });
    return res.data.filter((i) => isOut(i));
  } catch (err) {
    console.error('[newsletter] getSentIssues:', err);
    return [];
  }
}

export async function getSentIssue(edition: string, locale: string): Promise<NewsletterIssue | null> {
  if (!EDITION_RE.test(edition)) return null;
  const res = await strapiGet<StrapiListResponse<NewsletterIssue>>('newsletter-issues', {
    'filters[edition][$eq]': edition,
    locale,
  });
  const issue = res.data[0];
  return issue && isOut(issue) ? issue : null;
}
