'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { confirmNewsletter, type ConfirmState } from '../actions';

const INITIAL: ConfirmState = { status: 'idle' };

export default function ConfirmForm({ token }: { token: string }) {
  const t = useTranslations('newsletter.confirm');
  const [state, action, pending] = useActionState(confirmNewsletter, INITIAL);

  if (state.status === 'done' && (state.result === 'confirmed' || state.result === 'already')) {
    return (
      <div role="status">
        <p className="text-xl font-semibold text-[var(--color-primary)]">{t('confirmedTitle')}</p>
        <p className="mt-3 text-[var(--color-text-muted)] leading-relaxed">
          {state.result === 'confirmed' ? t('confirmed') : t('already')}
        </p>
        <Link href="/newsletter" className="mt-6 inline-block mono-label text-[var(--color-primary)] hover:underline">
          {t('toArchive')}
        </Link>
      </div>
    );
  }

  if (state.status === 'done') {
    return (
      <p role="alert" className="text-[var(--color-text-muted)] leading-relaxed">
        {state.result === 'expired' ? t('expired') : t('invalid')}
      </p>
    );
  }

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="t" value={token} />
      <p className="text-[var(--color-text-muted)] leading-relaxed">{t('intro')}</p>
      {state.status === 'error' && (
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">{t('error')}</p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg border border-[var(--color-primary)] bg-[var(--color-primary)]/10 px-6 py-3 font-mono text-sm font-semibold text-[var(--color-primary)] transition-all hover:bg-[var(--color-primary)]/20 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? t('pending') : t('button')}
      </button>
      <p className="text-xs text-[var(--color-text-dim)] leading-relaxed">{t('why')}</p>
    </form>
  );
}
