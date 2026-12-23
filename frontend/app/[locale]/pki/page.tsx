import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import PkiLab, { type ArticleRef, type ArticleTopic } from '@/components/pki/PkiLab';
import { getArticleBySlug } from '@/lib/strapi';
import PageHeader from '@/components/design/PageHeader';

interface PageProps {
  params: Promise<{ locale: string }>;
}

// Articles of the PKI series, and the one on 256-bit curves, with their slug per locale; only published ones are linked
const SERIES: Record<ArticleTopic, { de: string; en: string }> = {
  pki: { de: 'pki', en: 'pki' },
  mldsa: { de: 'ml-dsa-zertifikate', en: 'ml-dsa-certificates' },
  hybrid: { de: 'hybride-pqc-zertifikate', en: 'hybrid-pqc-certificates' },
  rootCa: { de: 'root-ca', en: 'root-ca' },
  curves: { de: 'ki-kryptoanalyse-curve25519-rsa', en: 'ai-cryptanalysis-curve25519-rsa' },
};

export const revalidate = 300;

export async function generateStaticParams() {
  return [{ locale: 'de' }, { locale: 'en' }];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pkiLab' });
  return {
    title: t('pageTitle'),
    description: t('metaDescription'),
    ...pageMeta(locale, '/pki', { title: `Beyond Shor: ${t('pageTitle')}`, description: t('metaDescription') }),
  };
}

async function publishedArticles(locale: string): Promise<ArticleRef[]> {
  const topics = Object.keys(SERIES) as ArticleTopic[];
  const found = await Promise.all(topics.map(async (topic): Promise<ArticleRef | null> => {
    const slug = SERIES[topic][locale === 'en' ? 'en' : 'de'];
    try {
      const a = await getArticleBySlug(slug, locale);
      return a ? { topic, slug, title: a.title } : null;
    } catch {
      return null;
    }
  }));
  return found.filter((a): a is ArticleRef => a !== null);
}

const ROLES = ['ca', 'ra', 'subscriber', 'relyingParty'] as const;
const COMPARE = ['trust', 'algorithms', 'transparency', 'lifetime', 'pq'] as const;
const NOTES = ['real', 'tls', 'acme', 'interop', 'composite', 'catalyst', 'mtc', 'simplified', 'shor'] as const;

export default async function PkiPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'pkiLab' });
  const articles = await publishedArticles(locale);
  const series = articles.filter((a) => a.topic !== 'curves');   // linked next to the profiles, not part of the PKI series

  return (
    <div className="wrap pb-20 pt-11">
      <PageHeader title={t('pageTitle')}>
        <p>{t('intro')}</p>
        <p><Link href={{ pathname: '/playground', hash: 'pki' }} className="link inline-flex min-h-11 items-center">{t('back')}</Link></p>
      </PageHeader>

      {/* What a PKI does */}
      <section aria-labelledby="basics-title" className="border-t-2 border-ink py-9">
        <h2 id="basics-title" className="text-[2.1rem]">{t('basics.title')}</h2>
        <p className="mt-3 max-w-[72ch]">{t('basics.text')}</p>
        <dl className="mb-6 mt-6 grid gap-x-14 sm:grid-cols-2">
          {ROLES.map((r) => (
            <div key={r} className="border-t border-ln py-4">
              <dt className="font-bold">{t(`basics.${r}.name`)}</dt>
              <dd className="m-0 mt-1">{t(`basics.${r}.desc`)}</dd>
            </div>
          ))}
        </dl>
        <p className="max-w-[72ch]">{t('basics.quantum')}</p>
      </section>

      {/* Internal vs. public */}
      <section aria-labelledby="compare-title" className="border-t-2 border-ink py-9">
        <h2 id="compare-title" className="text-[2.1rem]">{t('compare.title')}</h2>
        <p className="mb-6 mt-3 max-w-[72ch]">{t('compare.text')}</p>
        <table className="tbl stack-table">
          <thead>
            <tr>
              <td className="w-[22%]" />
              <th scope="col" className="w-[39%]">{t('scope.private')}</th>
              <th scope="col">{t('scope.web')}</th>
            </tr>
          </thead>
          <tbody>
            {COMPARE.map((k) => (
              <tr key={k}>
                <th scope="row">{t(`compare.${k}.label`)}</th>
                <td data-label={t('scope.private')}>{t(`compare.${k}.private`)}</td>
                <td data-label={t('scope.web')}>{t(`compare.${k}.web`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* The lab */}
      <section aria-labelledby="lab-title" className="border-t-2 border-ink py-9">
        <h2 id="lab-title" className="text-[2.1rem]">{t('labTitle')}</h2>
        <p className="mb-6 mt-3 max-w-[72ch]">{t('labIntro')}</p>
        <PkiLab articles={articles} />
      </section>

      {/* How it is built */}
      <section aria-labelledby="impl-title" className="border-t-2 border-ink py-9">
        <h2 id="impl-title" className="text-[2.1rem]">{t('impl.title')}</h2>
        <ul className="mt-4 max-w-[72ch] list-disc space-y-3 pl-5">
          {NOTES.map((k) => <li key={k}>{t(`impl.${k}`)}</li>)}
        </ul>
      </section>

      {series.length > 0 && (
        <section aria-labelledby="series-title" className="border-t-2 border-ink py-9">
          <h2 id="series-title" className="text-[2.1rem]">{t('series.title')}</h2>
          <ul className="m-0 mt-4 list-none p-0">
            {series.map((a) => (
              <li key={a.slug} className="border-b border-ln py-3">
                <Link href={{ pathname: '/blog/[slug]', params: { slug: a.slug } }} className="quiet text-[1.2rem] font-medium">{a.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
