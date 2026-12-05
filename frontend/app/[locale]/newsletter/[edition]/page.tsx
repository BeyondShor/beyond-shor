import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { pageMeta } from '@/lib/seo';
import { getSentIssue, EDITION_RE } from '@/lib/newsletter';
import BlockRenderer from '@/components/BlockRenderer';
import PqcSignatureBadge from '@/components/PqcSignatureBadge';
import NewsletterSignup from '@/components/NewsletterSignup';

export const revalidate = 300;

interface PageProps { params: Promise<{ locale: string; edition: string }> }

async function load(edition: string, locale: string) {
  if (!EDITION_RE.test(edition)) return null;
  try {
    return await getSentIssue(edition, locale);
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, edition } = await params;
  const issue = await load(edition, locale);
  if (!issue) return {};
  const href = { pathname: '/newsletter/[edition]' as const, params: { edition } };
  return {
    title: issue.subject,
    description: issue.preheader ?? undefined,
    ...pageMeta(locale, href, { title: issue.subject, description: issue.preheader ?? undefined }),
  };
}

export default async function NewsletterIssuePage({ params }: PageProps) {
  const { locale, edition } = await params;
  setRequestLocale(locale);
  const issue = await load(edition, locale);
  if (!issue) notFound();
  const t = await getTranslations('newsletter.issue');
  const date = issue.sendAt
    ? new Date(issue.sendAt).toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'Europe/Berlin' })
    : '';

  return (
    <div className="bg-[var(--color-bg-surface)]">
      <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24" aria-label={issue.subject}>
        <Link href="/newsletter" className="mono-label text-[var(--color-primary)] hover:underline">{t('back')}</Link>
        <p className="mono-label text-[var(--color-primary)] mt-8 mb-2">{t('label', { edition: issue.edition })}</p>
        <h1 className="hyphens-auto break-words text-3xl font-bold leading-snug text-[var(--color-text-base)] sm:text-4xl">{issue.subject}</h1>
        {date && <p className="mt-4 font-mono text-xs text-[var(--color-text-muted)]">{t('sentOn', { date })}</p>}

        {issue.pqcSignature && (
          <>
            <PqcSignatureBadge signature={issue.pqcSignature} documentId={issue.documentId} mode="newsletter" />
            <p className="-mt-3 mb-8 text-xs text-[var(--color-text-muted)]">{t('signatureNote')}</p>
          </>
        )}

        <BlockRenderer blocks={[{ __component: 'shared.rich-text', id: issue.id, body: issue.body }]} />

        <div className="mt-16">
          <NewsletterSignup locale={locale} source="archive" />
        </div>
      </article>
    </div>
  );
}
