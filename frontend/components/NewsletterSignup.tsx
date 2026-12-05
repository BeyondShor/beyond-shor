'use client';

import { useActionState, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import {
  subscribeNewsletter, getNewsletterChallenge, type NewsletterFormState,
} from '@/app/[locale]/newsletter/actions';

type Source = 'home' | 'article' | 'lagebild' | 'playground' | 'archive';
type Challenge = { question: string; token: string; issuedAt: number };

const INITIAL: NewsletterFormState = { status: 'idle' };
// The server accepts a challenge for 5–10 minutes; fetch a new one well before that.
const CHALLENGE_MAX_AGE_MS = 4 * 60 * 1000;

interface Props {
  locale: string;
  source: Source;
  /** Hide the "past issues" link (on the archive page itself). */
  hideArchiveLink?: boolean;
  className?: string;
}

/**
 * Newsletter sign-up: e-mail, newsletter language (preselected from the page,
 * changeable), math challenge, consent. Spam protection as on the contact form
 * (honeypot, timing, HMAC challenge, IP rate limit); the challenge is loaded
 * when the form scrolls into view so it also works on static pages.
 */
export default function NewsletterSignup({ locale, source, hideArchiveLink, className = '' }: Props) {
  const t = useTranslations('newsletter');
  const rootRef = useRef<HTMLElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const id = `nl-${source}`;

  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [language, setLanguage] = useState<'de' | 'en'>(locale === 'en' ? 'en' : 'de');
  const [email, setEmail] = useState('');
  const [answer, setAnswer] = useState('');
  const [consent, setConsent] = useState(false);

  const loadChallenge = useCallback(async () => {
    try {
      setChallenge(await getNewsletterChallenge());
      setAnswer('');
    } catch {
      setChallenge(null);
    }
  }, []);

  // Load the challenge once the form comes into view.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || challenge) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        void loadChallenge();
      }
    }, { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, [challenge, loadChallenge]);

  // Refresh a stale challenge when the visitor starts typing after a long read.
  const refreshIfStale = () => {
    if (challenge && Date.now() - challenge.issuedAt > CHALLENGE_MAX_AGE_MS) void loadChallenge();
  };

  const [state, action, pending] = useActionState(async (prev: NewsletterFormState, fd: FormData) => {
    const next = await subscribeNewsletter(prev, fd);
    if (next.refreshChallenge) await loadChallenge();
    return next;
  }, INITIAL);

  const v = (key: string) => t(`variants.${source}.${key}`);
  const canSubmit = email.includes('@') && answer.trim().length > 0 && consent && !!challenge;

  return (
    <section
      ref={rootRef}
      aria-labelledby={`${id}-title`}
      className={`relative overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-6 sm:p-8 ${className}`}
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 70% 60% at 100% 0%, rgba(6,182,212,0.08) 0%, transparent 70%)' }}
        aria-hidden="true"
      />
      <div className="relative">
        <p className="mono-label text-[var(--color-primary)] mb-2">{t('label')}</p>
        <h2 id={`${id}-title`} className="text-xl sm:text-2xl font-bold text-[var(--color-text-base)]">
          {v('title')}
        </h2>
        <p className="mt-3 max-w-2xl text-[var(--color-text-muted)] leading-relaxed">{v('text')}</p>
        <p className="mt-2 font-mono text-xs text-[var(--color-text-dim)]">{t('promises')}</p>

        {state.status === 'success' ? (
          <div role="status" className="mt-6 rounded-lg border border-[var(--color-primary)]/30 bg-[var(--color-primary)]/10 px-4 py-3 text-sm text-[var(--color-primary)]">
            {state.message}
          </div>
        ) : (
          <form ref={formRef} action={action} noValidate className="mt-6 space-y-4">
            {/* Honeypot */}
            <div className="absolute -left-[9999px] -top-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
              <input type="text" name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <input type="hidden" name="_t" value={challenge?.issuedAt ?? ''} readOnly />
            <input type="hidden" name="_c" value={challenge?.token ?? ''} readOnly />
            <input type="hidden" name="_locale" value={locale} />
            <input type="hidden" name="_source" value={source} />

            <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
              <div>
                <label htmlFor={`${id}-email`} className="block mono-label text-[var(--color-text-muted)] mb-2">
                  {t('emailLabel')}
                </label>
                <input
                  id={`${id}-email`}
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder={t('emailPlaceholder')}
                  value={email}
                  onFocus={refreshIfStale}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={state.field === 'email' || undefined}
                  className={inputCls(state.field === 'email')}
                />
              </div>

              <fieldset>
                <legend className="block mono-label text-[var(--color-text-muted)] mb-2">{t('languageLabel')}</legend>
                <div className="flex gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-1">
                  {(['de', 'en'] as const).map((l) => (
                    <label
                      key={l}
                      className={`cursor-pointer rounded-md px-3 py-2 font-mono text-sm transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-[var(--color-primary)] ${
                        language === l
                          ? 'bg-[var(--color-primary)] text-[var(--color-bg-base)]'
                          : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-base)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="language"
                        value={l}
                        checked={language === l}
                        onChange={() => setLanguage(l)}
                        className="sr-only"
                      />
                      {l === 'de' ? t('langDe') : t('langEn')}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            <div className="max-w-xs">
              <label htmlFor={`${id}-captcha`} className="block mono-label text-[var(--color-text-muted)] mb-2">
                {t('captchaLabel')}: {challenge ? `${challenge.question} = ?` : t('captchaLoading')}
              </label>
              <input
                id={`${id}-captcha`}
                name="_a"
                type="text"
                inputMode="numeric"
                required
                autoComplete="off"
                placeholder={t('captchaPlaceholder')}
                value={answer}
                disabled={!challenge}
                onFocus={refreshIfStale}
                onChange={(e) => setAnswer(e.target.value)}
                aria-invalid={state.field === 'captcha' || undefined}
                className={inputCls(state.field === 'captcha')}
              />
            </div>

            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                name="consent"
                required
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[var(--color-primary)]"
              />
              <span className="text-xs leading-relaxed text-[var(--color-text-muted)]">
                {t('consentPrefix')}{' '}
                <Link href="/datenschutz" className="text-[var(--color-primary)] hover:underline">
                  {t('consentLink')}
                </Link>
                {t('consentSuffix')}
              </span>
            </label>

            {state.status === 'error' && (
              <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                {state.message}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <button
                type="submit"
                disabled={pending || !canSubmit}
                className="rounded-lg border border-[var(--color-primary)] bg-[var(--color-primary)]/10 px-6 py-3 font-mono text-sm font-semibold text-[var(--color-primary)] transition-all hover:bg-[var(--color-primary)]/20 hover:shadow-[0_0_20px_rgba(6,182,212,0.2)] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]"
              >
                {pending ? t('submitting') : t('submit')}
              </button>
              {!hideArchiveLink && (
                <Link href="/newsletter" className="mono-label text-[var(--color-primary)] hover:underline">
                  {t('archiveLink')}
                </Link>
              )}
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

function inputCls(hasError: boolean): string {
  return [
    'w-full rounded-lg border bg-[var(--color-bg-surface)] px-4 py-3',
    'text-sm text-[var(--color-text-base)] placeholder:text-[var(--color-text-dim)]',
    'transition-colors focus:outline-none focus:ring-1 disabled:opacity-60',
    hasError
      ? 'border-red-500/50 focus:border-red-500 focus:ring-red-500/30'
      : 'border-[var(--color-border)] focus:border-[var(--color-primary)] focus:ring-[var(--color-primary)]/30',
  ].join(' ');
}
