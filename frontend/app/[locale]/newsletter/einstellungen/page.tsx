import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { getPreferences, plausibleManageLink, type Preferences } from '@/lib/newsletter';
import PreferencesForm from './PreferencesForm';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ id?: string; t?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'newsletter.prefs' });
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/** Reached from the link at the bottom of every newsletter mail. */
export default async function PreferencesPage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  const { id, t: token } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations('newsletter.prefs');

  let prefs: Preferences | null = null;
  let failed = false;
  if (plausibleManageLink(id, token)) {
    try {
      prefs = await getPreferences(id, token as string);
    } catch (err) {
      console.error('[newsletter] preferences:', err);
      failed = true;
    }
  }

  return (
    <div className="bg-[var(--color-bg-surface)]">
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6 sm:py-24">
        <p className="mono-label text-[var(--color-primary)] mb-2">{'// newsletter'}</p>
        <h1 className="text-3xl font-bold text-[var(--color-text-base)] sm:text-4xl">{t('title')}</h1>
        <div className="mt-8">
          {prefs ? (
            <PreferencesForm id={id as string} token={token as string} locale={locale} initial={prefs} />
          ) : (
            <p role="alert" className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-6 text-[var(--color-text-muted)] leading-relaxed">
              {failed ? t('error') : t('invalid')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
