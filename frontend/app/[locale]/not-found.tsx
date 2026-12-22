'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import PageHeader from '@/components/design/PageHeader';

export default function NotFoundPage() {
  const t = useTranslations('notFound');

  return (
    <div className="wrap pb-20 pt-11">
      <PageHeader title={t('title')}><p>{t('description')}</p></PageHeader>
      <Link href="/" className="btn">{t('back')}</Link>
    </div>
  );
}
