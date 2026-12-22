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
    <div className="space-y-12">
      <div className="max-w-[68ch]">
        <p className="font-bold">{t('for', { email: prefs.email })}</p>
        <p className="mt-2">
          {state.status === 'unsubscribed' ? t('unsubscribed') : statusText}
        </p>
        {state.status === 'saved' && <p role="status" className="mt-3 font-medium">{t('saved')}</p>}
        {state.status === 'error' && <p role="alert" className="mt-3 font-medium text-vult">{t('error')}</p>}

        {prefs.status === 'confirmed' && (
          <form action={action} className="mt-6 space-y-4">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="t" value={token} />
            <input type="hidden" name="intent" value="language" />
            <fieldset>
              <legend className="mb-2 font-bold">{t('languageLabel')}</legend>
              <div className="flex w-fit border-2 border-ink">
                {(['de', 'en'] as const).map((l) => (
                  <label
                    key={l}
                    className={`flex min-h-11 cursor-pointer items-center px-4 focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-safe ${
                      language === l ? 'bg-ink text-bg-base' : 'hover:underline hover:underline-offset-4'
                    }`}
                  >
                    <input type="radio" name="language" value={l} checked={language === l} onChange={() => setLanguage(l)} className="sr-only" />
                    {l === 'de' ? tn('langDe') : tn('langEn')}
                  </label>
                ))}
              </div>
            </fieldset>
            <button type="submit" disabled={pending || language === prefs.language} className="btn">
              {pending ? t('pending') : t('save')}
            </button>
          </form>
        )}
      </div>

      {(prefs.status === 'confirmed' || prefs.status === 'pending') && (
        <form action={action} className="max-w-[68ch] border-t border-ln pt-8">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="t" value={token} />
          <input type="hidden" name="intent" value="unsubscribe" />
          <h2 className="text-[1.5rem]">{t('unsubscribeTitle')}</h2>
          <p className="mt-2">{t('unsubscribeText')}</p>
          <button type="submit" disabled={pending} className="btn btn-outline mt-4">
            {pending ? t('pending') : t('unsubscribe')}
          </button>
        </form>
      )}

      {(prefs.status === 'unsubscribed' || prefs.status === 'bounced') && (
        <div>
          <p className="mb-4">{t('resubscribe')}</p>
          <NewsletterSignup locale={locale} source="archive" />
        </div>
      )}
    </div>
  );
}
