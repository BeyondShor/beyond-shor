import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import ConfirmForm from './ConfirmForm';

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
    <div className="bg-[var(--color-bg-surface)]">
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6 sm:py-24">
        <p className="mono-label text-[var(--color-primary)] mb-2">{'// newsletter'}</p>
        <h1 className="text-3xl font-bold text-[var(--color-text-base)] sm:text-4xl">{t('title')}</h1>
        <div className="mt-8 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-6 sm:p-8">
          {valid ? (
            <ConfirmForm token={token} />
          ) : (
            <p role="alert" className="text-[var(--color-text-muted)] leading-relaxed">{t('missing')}</p>
          )}
        </div>
      </div>
    </div>
  );
}
