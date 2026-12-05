import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRateLimiter, checkRateLimit } from '../lib/spam';
import { plausibleManageLink, isNewsletterLang, EDITION_RE, NEWSLETTER_SOURCES } from '../lib/newsletter';

describe('createRateLimiter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('allows up to max per window and blocks after', () => {
    const limit = createRateLimiter(5, 60 * 60 * 1000);
    for (let i = 0; i < 5; i++) expect(limit('1.1.1.1')).toBe(true);
    expect(limit('1.1.1.1')).toBe(false);
    expect(limit('2.2.2.2')).toBe(true);
  });

  it('resets after the window', () => {
    const limit = createRateLimiter(1, 1000);
    expect(limit('k')).toBe(true);
    expect(limit('k')).toBe(false);
    vi.advanceTimersByTime(1001);
    expect(limit('k')).toBe(true);
  });

  it('keeps separate budgets per limiter (newsletter does not eat the contact form budget)', () => {
    const newsletter = createRateLimiter(5, 60 * 60 * 1000);
    for (let i = 0; i < 5; i++) newsletter('9.9.9.9');
    expect(newsletter('9.9.9.9')).toBe(false);
    expect(checkRateLimit('9.9.9.9')).toBe(true);
  });
});

describe('newsletter helpers', () => {
  it('accepts only well-formed preference links', () => {
    expect(plausibleManageLink('fla2wx8kmakvdu1x08t2u1x2', 'd2ec48ea0609f309ab32e3547a542715')).toBe(true);
    expect(plausibleManageLink('fla2wx8kmakvdu1x08t2u1x2', 'D2EC48EA0609F309AB32E3547A542715')).toBe(false);
    expect(plausibleManageLink('../etc/passwd', 'd2ec48ea0609f309ab32e3547a542715')).toBe(false);
    expect(plausibleManageLink('fla2wx8kmakvdu1x08t2u1x2', 'd2ec48')).toBe(false);
    expect(plausibleManageLink(null, null)).toBe(false);
  });

  it('validates editions and languages', () => {
    expect(EDITION_RE.test('2026-12')).toBe(true);
    expect(EDITION_RE.test('2026-13')).toBe(false);
    expect(EDITION_RE.test('2026-1')).toBe(false);
    expect(EDITION_RE.test('bestaetigen')).toBe(false);
    expect(isNewsletterLang('de')).toBe(true);
    expect(isNewsletterLang('fr')).toBe(false);
  });

  it('lists every placement as a source', () => {
    expect([...NEWSLETTER_SOURCES].sort()).toEqual(['archive', 'article', 'home', 'lagebild', 'playground']);
  });
});
