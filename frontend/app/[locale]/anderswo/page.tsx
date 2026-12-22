import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { getAppearances, type Appearance } from '@/lib/strapi';
import { youTubeId } from '@/lib/youtube';
import PageHeader from '@/components/design/PageHeader';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'elsewhere' });
  return {
    title: t('title'),
    description: t('metaDescription'),
    ...pageMeta(locale, '/anderswo', { title: `Beyond Shor: ${t('title')}`, description: t('metaDescription') }),
  };
}

// Strapi "date" fields are plain YYYY-MM-DD strings — compare them as such
// so the server's timezone cannot shift an item between "upcoming" and "published".
function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'de-DE', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`));
}

export default async function ElsewherePage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations('elsewhere');
  const items = await getAppearances();

  const today = todayIso();
  // Upcoming items read best in chronological order (next one first)
  const upcoming = items.filter((a) => a.date > today).sort((a, b) => a.date.localeCompare(b.date));
  const published = items.filter((a) => a.date <= today);

  const byYear = new Map<string, Appearance[]>();
  for (const item of published) {
    const year = item.date.slice(0, 4);
    byYear.set(year, [...(byYear.get(year) ?? []), item]);
  }

  const groups = [
    ...(upcoming.length ? [{ id: 'upcoming', title: t('upcoming'), list: upcoming, upcoming: true }] : []),
    ...[...byYear].map(([year, list]) => ({ id: year, title: year, list, upcoming: false })),
  ];

  return (
    <div className="wrap pb-20 pt-11">
      <PageHeader title={t('title')}><p>{t('intro')}</p></PageHeader>

      {groups.length === 0 && <p className="border-t-2 border-ink pt-6" aria-live="polite">{t('empty')}</p>}
      {groups.map((g) => (
        <section key={g.id} aria-labelledby={`elsewhere-${g.id}`} className="grid gap-x-14 border-t-2 border-ink py-8 md:grid-cols-[180px_minmax(0,1fr)]">
          <h2 id={`elsewhere-${g.id}`} className="text-[2.1rem]">{g.title}</h2>
          <ul className="m-0 list-none p-0">
            {g.list.map((item) => (
              <li key={item.documentId} className="border-t border-ln py-6 first:border-0 first:pt-1">
                <AppearanceCard item={item} locale={locale} upcoming={g.upcoming} t={t} />
              </li>
            ))}
          </ul>
        </section>
      ))}

      <p className="note mt-8 max-w-[84ch]">{t('privacyNote')}</p>
    </div>
  );
}

type T = (key: string, values?: Record<string, string | number>) => string;

function AppearanceCard({ item, locale, upcoming = false, t }: {
  item: Appearance; locale: string; upcoming?: boolean; t: T;
}) {
  const summary = (locale === 'en' ? item.summaryEn || item.summaryDe : item.summaryDe || item.summaryEn) ?? null;
  const showLanguage = item.language.toLowerCase() !== locale;
  const date = formatDate(item.date, locale);
  const videoId = youTubeId(item.url);

  return (
    <article className="sm:flex sm:gap-7">
      {videoId && item.url && (
        // Duplicate of the title link for pointer users; hidden from keyboard and screen readers
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={-1}
          aria-hidden="true"
          className="group relative mb-4 block aspect-video shrink-0 overflow-hidden bg-pan sm:mb-0 sm:w-64 sm:self-start"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- served by our own route, already sized */}
          <img
            src={`/api/thumbnail/youtube/${videoId}`}
            alt=""
            width={480}
            height={360}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
          <span className="absolute bottom-0 left-0">
            <span className="flex h-11 w-11 items-center justify-center bg-ink text-bg-base">
              <svg viewBox="0 0 24 24" className="ml-0.5 h-5 w-5" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
            </span>
          </span>
        </a>
      )}
      <div className="min-w-0 flex-1">
        <h3 className="text-[1.35rem] leading-tight" lang={item.language.toLowerCase()}>
          {item.url
            ? <a href={item.url} target="_blank" rel="noopener noreferrer" className="quiet">{item.title}</a>
            : item.title}
        </h3>
        <p className="note mt-1">
          {[
            t(`kind_${item.kind}`), item.outlet, upcoming ? t('upcomingBadge', { date }) : date,
            showLanguage && t(`language_${item.language}`),
          ].filter(Boolean).join(', ')}
        </p>
        {summary && (
          <p className="mt-2 max-w-[68ch]">{summary}</p>
        )}

        {item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="link mt-1 inline-flex min-h-11 items-center"
          >
            {t(`link_${item.kind}`)}
            <span className="sr-only">{t('newTab')}</span>
          </a>
        )}
      </div>
    </article>
  );
}
