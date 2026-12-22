'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import PageHeader from '@/components/design/PageHeader';

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error('[page-error]', error);
  }, [error]);

  const t = useTranslations('error');

  return (
    <div className="wrap pb-20 pt-11">
      <PageHeader title={t('title')}><p>{t('description')}</p></PageHeader>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="btn">{t('retry')}</button>
        <Link href="/" className="btn btn-outline">{t('home')}</Link>
      </div>
    </div>
  );
}
