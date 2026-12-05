import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { pageMeta } from '@/lib/seo';
import NewsletterSignup from '@/components/NewsletterSignup';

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
    <div className="bg-[var(--color-bg-surface)]">
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-24">
        <header className="mb-10">
          <p className="mono-label text-[var(--color-primary)] mb-2">{'// newsletter'}</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--color-text-base)]">{t('title')}</h1>
          <p className="mt-4 max-w-3xl text-[var(--color-text-muted)] leading-relaxed">{t('intro')}</p>
        </header>
        <NewsletterSignup locale={locale} source="archive" />
      </div>
    </div>
  );
}
