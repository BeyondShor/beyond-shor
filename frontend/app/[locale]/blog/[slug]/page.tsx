import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { Link, getPathname } from '@/i18n/navigation';
import { LEGACY_SLUGS } from '@/lib/legacy-slugs';
import { getArticleBySlug, getArticleSlugByDocumentId, getStrapiUrl, getAllArticleLinks, getRelatedArticles } from '@/lib/strapi';
import BlockRenderer from '@/components/BlockRenderer';
import JsonLd from '@/components/JsonLd';
import SignatureBox from '@/components/SignatureBox';
import SignatureSeal from '@/components/design/SignatureSeal';
import ArticleCard from '@/components/ArticleCard';
import TableOfContents from '@/components/TableOfContents';
import ShareArticle from '@/components/ShareArticle';
import NewsletterSignup from '@/components/NewsletterSignup';
import { extractHeadings } from '@/lib/headings';
import { signaturePattern } from '@/lib/signature-pattern';
import { isSource } from '@/lib/footnotes';
import { goLiveDate, type ContentBlock } from '@/lib/types';

// No generateStaticParams here: the root layout reads the locale from the request, so this
// route renders dynamically anyway. With an empty list (Strapi unreachable during a build)
// Next.js would treat the route as static and answer every article with a 500.

// ─── Metadata ─────────────────────────────────────────────────────────────────

interface PageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const article = await getArticleBySlug(slug, locale);
  if (!article) return { title: 'Article not found' };

  const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const otherLocale = locale === 'de' ? 'en' : 'de';
  const otherSlug = await getArticleSlugByDocumentId(article.documentId, otherLocale);

  return {
    title: article.title,
    description: article.description ?? undefined,
    alternates: {
      canonical: `${BASE_URL}/${locale}/blog/${slug}`,
      languages: {
        [locale]: `${BASE_URL}/${locale}/blog/${slug}`,
        ...(otherSlug ? { [otherLocale]: `${BASE_URL}/${otherLocale}/blog/${otherSlug}` } : {}),
      },
    },
    openGraph: {
      title: article.title,
      description: article.description ?? undefined,
      type: 'article',
      url: `${BASE_URL}/${locale}/blog/${slug}`,
      siteName: 'Beyond Shor',
      publishedTime: goLiveDate(article),
      modifiedTime: article.updatedAt,
      authors: article.author?.name ? [article.author.name] : undefined,
      images: [{ url: '/og-default.png', width: 1200, height: 630, alt: 'Beyond Shor: Post-Quantum Cryptography' }],
    },
  };
}

// ─── Page ─────────────────────────────────────────────────────────────────────

const WORDS_PER_MINUTE = 200;

function readingMinutes(blocks: ContentBlock[]): number {
  const words = blocks.reduce((n, b) => n + ('body' in b && b.body ? b.body.split(/\s+/).filter(Boolean).length : 0), 0);
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/** Whether the text links to any source, and so ends with a list of them */
function hasSources(blocks: ContentBlock[]): boolean {
  return blocks.some((b) => b.__component === 'shared.rich-text'
    && [...b.body.matchAll(/\]\(\s*<?(https?:[^\s)>]+)/g)].some((m) => isSource(m[1])));
}

export default async function ArticlePage({ params }: PageProps) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const t = await getTranslations('article');

  const [article, autoLinks] = await Promise.all([
    getArticleBySlug(slug, locale),
    getAllArticleLinks(locale),
  ]);
  if (!article) {
    const renamed = LEGACY_SLUGS[slug];
    if (renamed) {
      permanentRedirect(getPathname({ locale, href: { pathname: '/blog/[slug]', params: { slug: renamed } } }));
    }
    notFound();
  }

  const relatedArticles = article.category?.slug
    ? await getRelatedArticles(article.category.slug, slug, locale)
    : [];

  const blocks = article.blocks ?? [];
  const headings = extractHeadings(blocks);
  if (hasSources(blocks)) headings.push({ id: 'quellen', text: t('sources'), level: 2 });

  const coverUrl = getStrapiUrl(article.cover?.url);

  const publishedDate = goLiveDate(article);
  const formattedDate = publishedDate
    ? new Date(publishedDate).toLocaleDateString(locale === 'de' ? 'de-DE' : 'en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'Europe/Berlin',
      })
    : null;

  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.description ?? undefined,
    datePublished: publishedDate,
    dateModified: article.updatedAt,
    ...(coverUrl ? { image: coverUrl } : {}),
    ...(article.author
      ? {
          author: {
            '@type': 'Person',
            name: article.author.name,
            email: article.author.email,
          },
        }
      : {}),
    publisher: {
      '@type': 'Organization',
      name: 'Beyond Shor',
    },
  };

  return (
    <>
      <JsonLd data={articleJsonLd} />

      <article className="wrap pt-6" aria-labelledby="article-title">
        <p><Link href="/blog" className="link inline-flex min-h-11 items-center">{t('backToBlog')}</Link></p>

        <header className="mt-5 grid items-end gap-x-14 gap-y-8 border-b-2 border-ink pb-10 md:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
          <div className="flex flex-col gap-5">
            <h1 id="article-title" className="hyphens-auto text-[clamp(2.25rem,4.6vw,3.6rem)] leading-[1.04] tracking-[-0.03em]">{article.title}</h1>
            {article.description && <p className="text-[1.25rem]">{article.description}</p>}
            <p className="note">
              <time dateTime={publishedDate}>{t('byline', { date: formattedDate ?? '', author: article.author?.name ?? 'Beyond Shor', minutes: readingMinutes(blocks) })}</time>
              {article.category && (
                <>
                  <br />
                  {t('topic')}{' '}
                  <Link href={{ pathname: '/blog', query: { category: article.category.slug } }} className="link">{article.category.name}</Link>
                </>
              )}
            </p>
          </div>
          {article.pqcSignature && (
            <div className="flex max-w-[340px] flex-col gap-2.5">
              <SignatureSeal signature={article.pqcSignature} id="article" detail="full" label={t('sealLabel')} className="aspect-square w-full" />
              <p className="note">
                {t('sealNote', { n: signaturePattern(article.pqcSignature, 'full').dimensions })}{' '}
                <a href="#signatur" className="link">{t('sealLink')}</a>
              </p>
            </div>
          )}
        </header>

        <div className="art-grid pb-20">
          <TableOfContents headings={headings} label={t('toc')} showLabel={t('tocShow')} />

          <div className="min-w-0 pt-8 lg:pt-11">
            {blocks.length > 0 && <BlockRenderer blocks={blocks} autoLinks={autoLinks} currentSlug={slug} footnotes />}

            {article.pqcSignature && (
              <div className="art-row !mt-14"><SignatureBox signature={article.pqcSignature} documentId={article.documentId} /></div>
            )}

            <div className="art-row !mt-10">
              <ShareArticle
                title={article.title}
                url={`${process.env.NEXT_PUBLIC_SITE_URL ?? ''}/${locale}/blog/${article.slug}`}
              />
            </div>

            {relatedArticles.length > 0 && (
              <div className="art-row !mt-14">
                <section aria-labelledby="read-on">
                  <h2 id="read-on" className="border-b-2 border-ink pb-3.5 text-[1.75rem]">{t('readOn')}</h2>
                  <ul className="m-0 list-none p-0">
                    {relatedArticles.map((related) => (
                      <li key={related.documentId} className="border-b border-ln"><ArticleCard article={related} locale={locale} /></li>
                    ))}
                  </ul>
                </section>
              </div>
            )}
          </div>
        </div>
      </article>

      <NewsletterSignup locale={locale} source="article" />
    </>
  );
}
