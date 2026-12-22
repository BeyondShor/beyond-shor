import path from 'path';
import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { pageMeta } from '@/lib/seo';
import { getTimelineEvents } from '@/lib/strapi';
import { parseTimeline } from '@/lib/parseTimeline';
import QDay from '@/components/QDay';
import Timeline from '@/components/Timeline';

interface PageProps { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'timeline' });
  return {
    title: t('title'),
    description: t('metaDescription'),
    ...pageMeta(locale, '/timeline', { title: t('title'), description: t('metaDescription') }),
  };
}

export default async function TimelinePage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('timeline');

  // The Markdown file is the fallback for when Strapi is unreachable or empty
  let events = await getTimelineEvents(locale);
  if (events.length === 0) {
    const lang = locale === 'en' ? 'en' : 'de';
    events = parseTimeline(path.join(process.cwd(), 'data', `timeline_${lang}.md`), lang);
  }
  const currentYear = new Date().getFullYear();

  return (
    <div className="wrap pb-20 pt-11">
      <header className="grid items-end gap-x-16 gap-y-5 pb-12 lg:grid-cols-2">
        <h1 className="text-[clamp(2.6rem,6vw,4.5rem)] leading-none tracking-[-0.035em]">{t('title')}</h1>
        <p>{t('intro')}</p>
      </header>
      <Timeline events={events} currentYear={currentYear} />
      <QDay timelineLink={false} currentYear={currentYear} />
    </div>
  );
}
