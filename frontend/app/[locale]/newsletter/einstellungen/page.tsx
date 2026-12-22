import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { getPreferences, plausibleManageLink, type Preferences } from '@/lib/newsletter';
import PreferencesForm from './PreferencesForm';
import PageHeader from '@/components/design/PageHeader';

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
    <div className="wrap pb-20 pt-11">
      <PageHeader title={t('title')} />
      <div className="border-t-2 border-ink pt-8">
        {prefs ? (
          <PreferencesForm id={id as string} token={token as string} locale={locale} initial={prefs} />
        ) : (
          <p role="alert" className="max-w-[68ch]">{failed ? t('error') : t('invalid')}</p>
        )}
      </div>
    </div>
  );
}
