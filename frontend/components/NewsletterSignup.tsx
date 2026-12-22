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
  className?: string;
}

/**
 * Newsletter sign-up: e-mail, newsletter language (preselected from the page,
 * changeable), math challenge, consent. Spam protection as on the contact form
 * (honeypot, timing, HMAC challenge, IP rate limit); the challenge is loaded
 * when the form scrolls into view so it also works on static pages.
 */
export default function NewsletterSignup({ locale, source, className = '' }: Props) {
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
    <section ref={rootRef} aria-labelledby={`${id}-title`} className={`band-dark ${className}`}>
      <div className="wrap grid gap-x-14 gap-y-8 py-14 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <h2 id={`${id}-title`} className="text-[2.1rem] sm:text-[2.5rem]">{v('title')}</h2>
          <p>{v('text')}</p>
          <p className="note">{t('promises')}</p>
        </div>

        {state.status === 'success' ? (
          <p role="status" className="self-center border-2 border-safe px-5 py-4">{state.message}</p>
        ) : (
          <form ref={formRef} action={action} noValidate className="relative flex flex-col gap-5">
            {/* Honeypot */}
            <div className="absolute -left-[9999px] -top-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
              <input type="text" name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <input type="hidden" name="_t" value={challenge?.issuedAt ?? ''} readOnly />
            <input type="hidden" name="_c" value={challenge?.token ?? ''} readOnly />
            <input type="hidden" name="_locale" value={locale} />
            <input type="hidden" name="_source" value={source} />

            <div>
              <label htmlFor={`${id}-email`} className="mb-1.5 block font-bold">{t('emailLabel')}</label>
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

            <div className="grid gap-5 sm:grid-cols-2">
              <fieldset>
                <legend className="mb-1.5 block font-bold">{t('languageLabel')}</legend>
                <div className="flex min-h-12 items-center gap-6">
                  {(['de', 'en'] as const).map((l) => (
                    <label key={l} className="flex min-h-11 cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="language"
                        value={l}
                        checked={language === l}
                        onChange={() => setLanguage(l)}
                        className="h-5 w-5 accent-ink"
                      />
                      {l === 'de' ? t('langDe') : t('langEn')}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div>
                <label htmlFor={`${id}-captcha`} className="mb-1.5 block font-bold">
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
            </div>

            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                name="consent"
                required
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-ink"
              />
              <span className="note">
                {t('consentPrefix')}{' '}
                <Link href="/datenschutz" className="link">{t('consentLink')}</Link>
                {t('consentSuffix')}
              </span>
            </label>

            {state.status === 'error' && (
              <p role="alert" className="border-2 border-vult px-4 py-3 text-vult">{state.message}</p>
            )}

            <button type="submit" disabled={pending || !canSubmit} className="btn self-start">
              {pending ? t('submitting') : t('submit')}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

function inputCls(hasError: boolean): string {
  return `min-h-12 w-full border-2 bg-bg-base px-3.5 text-ink disabled:opacity-60 ${hasError ? 'border-vult' : 'border-ink'}`;
}
