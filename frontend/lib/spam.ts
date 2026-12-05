/**
 * Spam protection utilities for the contact form and the newsletter sign-up.
 *
 * Four independent layers:
 *   1. Honeypot  — hidden field; bots fill it, humans don't
 *   2. Timing    — minimum 3 s between page load and submit
 *   3. Math CAPTCHA — server-generated arithmetic question, HMAC-signed token,
 *                     no sessions needed, auto-expires after 5 minutes
 *   4. Rate limit   — 3 submissions per IP per hour (in-memory)
 */

import crypto from 'node:crypto';

// ─── Math CAPTCHA ─────────────────────────────────────────────────────────────

const CAPTCHA_SECRET = (() => {
  const s = process.env.CONTACT_CAPTCHA_SECRET;
  if (!s) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('CONTACT_CAPTCHA_SECRET must be set in production');
    }
    return 'dev-fallback-secret-change-in-prod';
  }
  return s;
})();
const CAPTCHA_WINDOW_S = 300; // token valid for 5 minutes

function captchaHmac(answer: string, window: number): string {
  // cbom: contact-form
  return crypto
    .createHmac('sha256', CAPTCHA_SECRET)
    .update(`${answer}:${window}`)
    .digest('hex');
}

/**
 * Call in a Server Component to generate a question and a signed token.
 * issuedAt (ms) is when the form was served — the timing check measures from it.
 */
export function generateMathChallenge(): { question: string; token: string; issuedAt: number } {
  const a = Math.floor(Math.random() * 10) + 1;
  const b = Math.floor(Math.random() * 10) + 1;
  const answer = String(a + b);
  const issuedAt = Date.now();
  const window = Math.floor(issuedAt / 1000 / CAPTCHA_WINDOW_S);
  return { question: `${a} + ${b}`, token: captchaHmac(answer, window), issuedAt };
}

/**
 * Validate the CAPTCHA in a Server Action.
 * Accepts answers from the current and the previous time window
 * to avoid rejections at window boundaries.
 */
export function validateMathChallenge(answer: string, token: string): boolean {
  if (!/^\d{1,3}$/.test(answer)) return false;
  if (!/^[0-9a-f]{64}$/.test(token)) return false;

  const window = Math.floor(Date.now() / 1000 / CAPTCHA_WINDOW_S);
  for (const w of [window, window - 1]) {
    const expected = captchaHmac(answer, w);
    try {
      if (
        crypto.timingSafeEqual(
          Buffer.from(expected, 'hex'),
          Buffer.from(token, 'hex'),
        )
      ) {
        return true;
      }
    } catch {
      // Buffer length mismatch → invalid
    }
  }
  return false;
}

// ─── Rate Limiting ────────────────────────────────────────────────────────────

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

/**
 * In-memory fixed-window limiter, one bucket per key (usually the client IP).
 * Each form gets its own limiter so the contact form and the newsletter
 * sign-up don't share a budget.
 */
export function createRateLimiter(max: number, windowMs: number): (key: string) => boolean {
  const store = new Map<string, RateLimitEntry>();
  return (key: string) => {
    const now = Date.now();

    // Periodically prune expired entries to prevent unbounded memory growth
    if (store.size > 500) {
      for (const [k, val] of store) {
        if (val.resetAt < now) store.delete(k);
      }
    }

    const entry = store.get(key);
    if (!entry || entry.resetAt < now) {
      store.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (entry.count >= max) return false;
    entry.count += 1;
    return true;
  };
}

/** Contact form: 3 submissions per IP per hour. Returns false if blocked. */
export const checkRateLimit = createRateLimiter(3, 60 * 60 * 1000);
