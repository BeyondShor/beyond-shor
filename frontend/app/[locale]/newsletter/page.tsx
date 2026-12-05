import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { pageMeta } from '@/lib/seo';
import { getSentIssues } from '@/lib/newsletter';
import NewsletterSignup from '@/components/NewsletterSignup';

export const revalidate = 300;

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

export default async function NewsletterArchivePage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('newsletter.archive');
  const issues = await getSentIssues(locale);
  const fmt = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'Europe/Berlin' }) : '';

  return (
    <div className="bg-[var(--color-bg-surface)]">
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-24">
        <header className="mb-10">
          <p className="mono-label text-[var(--color-primary)] mb-2">{'// newsletter'}</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--color-text-base)]">{t('title')}</h1>
          <p className="mt-4 max-w-3xl text-[var(--color-text-muted)] leading-relaxed">{t('intro')}</p>
        </header>

        <NewsletterSignup locale={locale} source="archive" hideArchiveLink />

        <section className="mt-16" aria-labelledby="nl-archive-heading">
          <h2 id="nl-archive-heading" className="text-xl font-bold text-[var(--color-text-base)] mb-6">{t('listTitle')}</h2>
          {issues.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[var(--color-border)] p-8 text-center font-mono text-sm text-[var(--color-text-muted)]">
              {t('empty')}
            </p>
          ) : (
            <ul className="divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)]">
              {issues.map((issue) => (
                <li key={issue.documentId}>
                  <Link
                    href={{ pathname: '/newsletter/[edition]', params: { edition: issue.edition } }}
                    className="group flex flex-col gap-1 p-5 transition-colors hover:bg-[var(--color-bg-elevated)] sm:flex-row sm:items-baseline sm:gap-6"
                  >
                    <span className="shrink-0 font-mono text-xs text-[var(--color-text-muted)] sm:w-36">{fmt(issue.sendAt)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-[var(--color-text-base)] group-hover:text-[var(--color-primary)]">{issue.subject}</span>
                      {issue.preheader && <span className="mt-1 block text-sm text-[var(--color-text-muted)]">{issue.preheader}</span>}
                    </span>
                    <span className="mono-label text-[var(--color-primary)]">{t('read')}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
