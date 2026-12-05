'use client';

import { useActionState, useState } from 'react';
import { useTranslations } from 'next-intl';
import NewsletterSignup from '@/components/NewsletterSignup';
import { savePreferences, type PreferencesState } from '../actions';
import type { Preferences } from '@/lib/newsletter';

interface Props {
  id: string;
  token: string;
  locale: string;
  initial: Preferences;
}

const btn =
  'rounded-lg border px-5 py-2.5 font-mono text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50';

export default function PreferencesForm({ id, token, locale, initial }: Props) {
  const t = useTranslations('newsletter.prefs');
  const tn = useTranslations('newsletter');
  const [state, action, pending] = useActionState<PreferencesState, FormData>(savePreferences, { status: 'idle', prefs: initial });
  const prefs = state.prefs ?? initial;
  const [language, setLanguage] = useState(prefs.language);

  const statusText = {
    confirmed: t('statusConfirmed'),
    pending: t('statusPending'),
    unsubscribed: t('statusUnsubscribed'),
    bounced: t('statusBounced'),
  }[prefs.status];

  if (state.status === 'invalid') {
    return <p role="alert" className="text-[var(--color-text-muted)]">{t('invalid')}</p>;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-6 sm:p-8">
        <p className="font-mono text-sm text-[var(--color-text-base)]">{t('for', { email: prefs.email })}</p>
        <p className="mt-2 text-[var(--color-text-muted)]">
          {state.status === 'unsubscribed' ? t('unsubscribed') : statusText}
        </p>
        {state.status === 'saved' && <p role="status" className="mt-3 text-sm text-[var(--color-primary)]">{t('saved')}</p>}
        {state.status === 'error' && <p role="alert" className="mt-3 text-sm text-red-400">{t('error')}</p>}

        {prefs.status === 'confirmed' && (
          <form action={action} className="mt-6 space-y-4">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="t" value={token} />
            <input type="hidden" name="intent" value="language" />
            <fieldset>
              <legend className="mono-label text-[var(--color-text-muted)] mb-2">{t('languageLabel')}</legend>
              <div className="flex w-fit gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-1">
                {(['de', 'en'] as const).map((l) => (
                  <label
                    key={l}
                    className={`cursor-pointer rounded-md px-3 py-2 font-mono text-sm transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-[var(--color-primary)] ${
                      language === l ? 'bg-[var(--color-primary)] text-[var(--color-bg-base)]' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-base)]'
                    }`}
                  >
                    <input type="radio" name="language" value={l} checked={language === l} onChange={() => setLanguage(l)} className="sr-only" />
                    {l === 'de' ? tn('langDe') : tn('langEn')}
                  </label>
                ))}
              </div>
            </fieldset>
            <button type="submit" disabled={pending || language === prefs.language} className={`${btn} border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)] hover:bg-[var(--color-primary)]/20`}>
              {pending ? t('pending') : t('save')}
            </button>
          </form>
        )}
      </div>

      {(prefs.status === 'confirmed' || prefs.status === 'pending') && (
        <form action={action} className="rounded-xl border border-[var(--color-border)] p-6 sm:p-8">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="t" value={token} />
          <input type="hidden" name="intent" value="unsubscribe" />
          <h2 className="text-lg font-semibold text-[var(--color-text-base)]">{t('unsubscribeTitle')}</h2>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">{t('unsubscribeText')}</p>
          <button type="submit" disabled={pending} className={`${btn} mt-4 border-red-500/40 text-red-400 hover:bg-red-500/10`}>
            {pending ? t('pending') : t('unsubscribe')}
          </button>
        </form>
      )}

      {(prefs.status === 'unsubscribed' || prefs.status === 'bounced') && (
        <div>
          <p className="mb-4 text-sm text-[var(--color-text-muted)]">{t('resubscribe')}</p>
          <NewsletterSignup locale={locale} source="archive" hideArchiveLink />
        </div>
      )}
    </div>
  );
}
