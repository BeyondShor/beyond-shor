import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import ConfirmForm from './ConfirmForm';
import PageHeader from '@/components/design/PageHeader';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ t?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'newsletter.confirm' });
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/**
 * Double opt-in landing page. Opening the link does nothing by itself (mail
 * scanners pre-fetch links); the visitor confirms with a button (POST).
 */
export default async function ConfirmPage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  const { t: token } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations('newsletter.confirm');
  const valid = typeof token === 'string' && /^[A-Za-z0-9_-]{40,60}$/.test(token);

  return (
    <div className="wrap pb-20 pt-11">
      <PageHeader title={t('title')} />
      <div className="max-w-[68ch] border-t-2 border-ink pt-8">
        {valid ? <ConfirmForm token={token} /> : <p role="alert">{t('missing')}</p>}
      </div>
    </div>
  );
}
