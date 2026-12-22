import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getArticlesForFeed } from '@/lib/strapi';
import { goLiveDate, type RichTextBlock } from '@/lib/types';
import RssCopyButton from '@/components/RssCopyButton';
import PageHeader from '@/components/design/PageHeader';

interface PageProps {
  params: Promise<{ locale: string }>;
}

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

function stripMarkdown(md: string): string {
  return md
    .replace(/#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`{1,3}[^`]*`{1,3}/g, '')
    .replace(/^[-*+]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/^>\s+/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'rss' });
  return {
    title: t('title'),
    description: t('metaDescription'),
    ...pageMeta(locale, '/rss', { title: t('title'), description: t('metaDescription') }),
  };
}

export default async function RssPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations('rss');
  const feedUrl = `${SITE_URL}/${locale}/feed.xml`;

  const res = await getArticlesForFeed(locale, 3).catch(() => null);
  const articles = res?.data ?? [];

  return (
    <div className="wrap pb-20 pt-11">
      <PageHeader title={t('title')}><p>{t('intro')}</p></PageHeader>

      <h2 className="mb-3 text-[1.5rem]">{t('feedUrlLabel')}</h2>
      <RssCopyButton url={feedUrl} copyLabel={t('copyButton')} copiedLabel={t('copied')} />

      <h2 className="mt-14 border-b-2 border-ink pb-3.5 text-[1.5rem]">{t('previewLabel')}</h2>
      {articles.length === 0 ? (
        <p className="mt-5">{t('previewEmpty')}</p>
      ) : (
        <ol className="m-0 list-none p-0">
          {articles.map((article) => {
            const firstRichText = article.blocks?.find(
              (b): b is RichTextBlock => b.__component === 'shared.rich-text',
            );
            const teaser = firstRichText ? stripMarkdown(firstRichText.body) : null;
            const pubDate = new Date(goLiveDate(article)).toLocaleDateString(
              locale === 'de' ? 'de-DE' : 'en-US',
              { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' },
            );
            return (
              <li key={article.id} className="border-b border-ln py-5">
                <Link href={{ pathname: '/blog/[slug]', params: { slug: article.slug } }} className="quiet text-[1.35rem] font-medium leading-tight">
                  {article.title}
                </Link>
                <p className="note mt-1">{pubDate}</p>
                {teaser && <p className="mt-2 line-clamp-3 max-w-[84ch]">{teaser}</p>}
              </li>
            );
          })}
        </ol>
      )}
      <p className="mt-7"><Link href="/blog" className="link inline-flex min-h-11 items-center">{t('backToBlog')}</Link></p>
    </div>
  );
}
