import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { getImpressum } from '@/lib/strapi';
import BlockRenderer from '@/components/BlockRenderer';
import PageHeader from '@/components/design/PageHeader';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'impressum' });
  return {
    title: t('fallbackTitle'),
    description: t('metaDescription'),
    robots: { index: false, follow: false },
  };
}

export default async function ImpressumPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations('impressum');

  const impressum = await getImpressum(locale);

  return (
    <div className="wrap pb-20 pt-11">
      <PageHeader title={impressum?.title ?? t('fallbackTitle')} />
      {impressum?.blocks?.length ? <BlockRenderer blocks={impressum.blocks} /> : <p aria-live="polite">{t('notConfiguredDesc')}</p>}
    </div>
  );
}
