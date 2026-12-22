'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { confirmNewsletter, type ConfirmState } from '../actions';

const INITIAL: ConfirmState = { status: 'idle' };

export default function ConfirmForm({ token }: { token: string }) {
  const t = useTranslations('newsletter.confirm');
  const [state, action, pending] = useActionState(confirmNewsletter, INITIAL);

  if (state.status === 'done' && (state.result === 'confirmed' || state.result === 'already')) {
    return (
      <div role="status">
        <p className="text-[1.5rem] font-medium leading-tight">{t('confirmedTitle')}</p>
        <p className="mt-3">
          {state.result === 'confirmed' ? t('confirmed') : t('already')}
        </p>
      </div>
    );
  }

  if (state.status === 'done') {
    return (
      <p role="alert">
        {state.result === 'expired' ? t('expired') : t('invalid')}
      </p>
    );
  }

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="t" value={token} />
      <p>{t('intro')}</p>
      {state.status === 'error' && (
        <p role="alert" className="font-medium text-vult">{t('error')}</p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="btn"
      >
        {pending ? t('pending') : t('button')}
      </button>
      <p className="note">{t('why')}</p>
    </form>
  );
}
