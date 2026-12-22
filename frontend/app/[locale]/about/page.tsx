import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { getAbout } from '@/lib/strapi';
import BlockRenderer from '@/components/BlockRenderer';
import PageHeader from '@/components/design/PageHeader';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'about' });
  return {
    title: t('fallbackTitle'),
    description: t('metaDescription'),
    ...pageMeta(locale, '/about', { title: t('fallbackTitle'), description: t('metaDescription') }),
  };
}

export default async function AboutPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations('about');

  let about: Awaited<ReturnType<typeof getAbout>> = null;
  try {
    about = await getAbout(locale);
  } catch {
    // Strapi offline — show placeholder
  }

  return (
    <div className="wrap pb-20 pt-11">
      <PageHeader title={about?.title ?? t('fallbackTitle')} />
      {about?.blocks?.length ? <BlockRenderer blocks={about.blocks} /> : <p aria-live="polite">{t('notConfiguredDesc')}</p>}
    </div>
  );
}
