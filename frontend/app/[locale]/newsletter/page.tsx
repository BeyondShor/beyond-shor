import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { pageMeta } from '@/lib/seo';
import NewsletterSignup from '@/components/NewsletterSignup';
import PageHeader from '@/components/design/PageHeader';

interface PageProps { params: Promise<{ locale: string }> }

export async function generateStaticParams() {
  return [{ locale: 'de' }, { locale: 'en' }];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'newsletter.archive' });
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    ...pageMeta(locale, '/newsletter', { title: t('metaTitle'), description: t('metaDescription') }),
  };
}

/** Sign-up page (footer link, target after confirming). Past issues are not published. */
export default async function NewsletterPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('newsletter.archive');

  return (
    <>
      <div className="wrap pt-11"><PageHeader title={t('title')}><p>{t('intro')}</p></PageHeader></div>
      <NewsletterSignup locale={locale} source="archive" />
    </>
  );
}
