import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { getDatenschutz } from '@/lib/strapi';
import BlockRenderer from '@/components/BlockRenderer';
import PageHeader from '@/components/design/PageHeader';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'datenschutz' });
  return {
    title: t('fallbackTitle'),
    description: t('metaDescription'),
    robots: { index: false, follow: false },
  };
}

export default async function DatenschutzPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations('datenschutz');

  const datenschutz = await getDatenschutz(locale);

  return (
    <div className="wrap pb-20 pt-11">
      <PageHeader title={datenschutz?.title ?? t('fallbackTitle')} />
      {datenschutz?.blocks?.length ? <BlockRenderer blocks={datenschutz.blocks} /> : <p aria-live="polite">{t('notConfiguredDesc')}</p>}
    </div>
  );
}
