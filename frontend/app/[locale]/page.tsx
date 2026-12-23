import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getArticles } from '@/lib/strapi';
import { findCell, formatMonth, formatNumber, formatPercent, loadLagebild, type Category } from '@/lib/pqc-lagebild';
import ArticleCard from '@/components/ArticleCard';
import ByteField from '@/components/design/ByteField';
import NewsletterSignup from '@/components/NewsletterSignup';
import QDay from '@/components/QDay';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'home' });
  return {
    title: { absolute: t('metaTitle') },
    description: t('metaDescription'),
    ...pageMeta(locale, '/', { title: t('metaTitle'), description: t('metaDescription') }),
  };
}

/** Public keys drawn to scale on the start page */
const KEYS = [
  { id: 'x25519', name: 'X25519', bytes: 32, kind: 'vulnerable' },
  { id: 'rsa', name: 'RSA-3072', bytes: 384, kind: 'vulnerable' },
  { id: 'mlkem', name: 'ML-KEM-768', bytes: 1184, kind: 'safe' },
  { id: 'frodo', name: 'FrodoKEM-976', bytes: 15632, kind: 'safe' },
] as const;

const CATEGORIES: Category[] = ['all', 'corporations', 'other', 'institutions', 'kritis'];

const TOOLS = [
  { key: 'playground', href: '/playground' },
  { key: 'pki', href: '/pki' },
  { key: 'rbe', href: '/rbe' },
  { key: 'cbom', href: '/cbom' },
] as const;

export default async function HomePage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations('home');
  const tr = await getTranslations('pqcLagebild');

  let articles: Awaited<ReturnType<typeof getArticles>>['data'] = [];
  try {
    const res = await getArticles(1, 7, locale);
    articles = res.data;
  } catch {
    // Strapi not running yet: the section says so
  }
  const [lead, ...more] = articles;

  const report = loadLagebild().latest?.data ?? null;
  // Same default as on the report page: Germany for German readers, the EU for everyone else
  const view = locale === 'de' ? 'de' : 'eu';
  const region = locale === 'de' ? 'DE' : 'EU';
  const rows = CATEGORIES.flatMap((category) => {
    const cell = findCell(report, view, region, category);
    return cell ? [{ category, n: cell.web.reachable, share: cell.web.pq / cell.web.reachable }] : [];
  });
  const total = rows.find((r) => r.category === 'all');

  return (
    <>
      <section className="wrap pb-[72px] pt-12" aria-labelledby="hero-heading">
        <div className="grid items-end gap-x-16 gap-y-6 lg:grid-cols-2">
          <h1 id="hero-heading" className="text-[clamp(2.6rem,6.2vw,4.9rem)] leading-none tracking-[-0.035em]">{t('heroTitle')}</h1>
          <div className="flex flex-col gap-[22px]">
            <p className="text-[1.25rem]">{t('heroSubtitle')}</p>
            <p>{t.rich('heroAuthor', { about: (c) => <Link href="/about" className="link">{c}</Link> })}</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/blog" className="btn">{t('ctaBlog')}</Link>
              <Link href="/pqc-lagebild" className="btn btn-outline">{t('ctaLagebild')}</Link>
            </div>
          </div>
        </div>

        <figure className="m-0 mt-14 flex flex-col gap-[26px]">
          <figcaption className="flex flex-wrap justify-between gap-x-10 gap-y-2 border-t-2 border-ink pt-3">
            <strong className="font-bold">{t('keys.title')}</strong>
            <span className="flex flex-wrap gap-x-6 gap-y-1">
              <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="h-3.5 w-3.5 border-[3px] border-vul" />{t('keys.vulnerable')}</span>
              <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="fill-safe h-3.5 w-3.5" />{t('keys.safe')}</span>
            </span>
          </figcaption>
          {KEYS.map((k) => {
            const label = t('keys.aria', { name: k.name, bytes: k.bytes, verdict: t(k.kind === 'safe' ? 'keys.ariaSafe' : 'keys.ariaVulnerable') });
            return (
              <div key={k.id} className="grid items-start gap-x-[30px] gap-y-2 md:grid-cols-[170px_minmax(0,1fr)]">
                <p className="leading-[1.3]">
                  <strong className="font-bold">{k.name}</strong><br />
                  {t('keys.bytes', { n: k.bytes })}<br />
                  <span className="note">{t(`keys.note.${k.id}`)}</span>
                </p>
                <div>
                  <ByteField id={`${k.id}-wide`} bytes={k.bytes} perRow={184} pitch={5} kind={k.kind} label={label} className="hidden md:block" />
                  <ByteField id={`${k.id}-narrow`} bytes={k.bytes} perRow={118} pitch={3} kind={k.kind} label={label} className="md:hidden" />
                </div>
              </div>
            );
          })}
          <p className="note max-w-[78ch]">{t('keys.mceliece')}</p>
        </figure>
      </section>

      <section className="wrap" aria-labelledby="articles-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 border-t-2 border-ink pt-8">
          <h2 id="articles-heading" className="text-[2.1rem] sm:text-[2.5rem]">{t('latestArticles')}</h2>
          <p className="note max-w-[62ch]">{t('sealNote')}</p>
        </div>
        {lead ? (
          <div className="mt-8 grid gap-x-16 gap-y-9 lg:grid-cols-2">
            <ArticleCard article={lead} locale={locale} variant="lead" />
            <div>
              <ul className="m-0 list-none border-t border-ln p-0">
                {more.map((article) => (
                  <li key={article.documentId} className="border-b border-ln"><ArticleCard article={article} locale={locale} /></li>
                ))}
              </ul>
              <p className="mt-5"><Link href="/blog" className="link inline-flex min-h-11 items-center">{t('viewAll')}</Link></p>
            </div>
          </div>
        ) : (
          <p className="mt-8" aria-live="polite">{t('noArticlesDesc')}</p>
        )}
      </section>

      {report && total && (
        <section className="wrap mt-20">
          <div className="sec">
            <div className="flex flex-col gap-[18px]">
              <h2 className="text-[2.1rem] sm:text-[2.5rem]">{t('report.title', { n: Math.round(total.share * 100) })}</h2>
              <p>{t(`report.text.${view}`)}</p>
              <p><Link href="/pqc-lagebild" className="btn btn-outline">{t('report.link', { month: formatMonth(report.month, locale) })}</Link></p>
            </div>
            <div>
              {rows.map((r) => (
                <div key={r.category} className="grid grid-cols-[minmax(0,1fr)_60px] items-center gap-x-4 gap-y-1.5 border-b border-ln py-3 md:grid-cols-[minmax(0,240px)_minmax(0,1fr)_64px]">
                  <span>{tr(`category.${r.category}`)}<span className="note block">{t('report.sites', { n: formatNumber(r.n, locale) })}</span></span>
                  <span aria-hidden="true" className="col-span-2 row-start-2 flex h-[26px] gap-0.5 md:col-span-1 md:row-start-auto">
                    <span className="fill-safe" style={{ width: `${r.share * 100}%` }} />
                    <span className="fill-vul flex-1" />
                  </span>
                  <strong className="text-right text-[1.25rem] font-bold">{formatPercent(r.share, locale)}</strong>
                </div>
              ))}
              <p className="note mt-3.5">{t('report.legend')}</p>
            </div>
          </div>
        </section>
      )}

      <div className="wrap"><QDay currentYear={new Date().getFullYear()} /></div>

      <section className="wrap" aria-labelledby="tools-heading">
        <div className="sec">
          <div className="flex flex-col gap-[18px]">
            <h2 id="tools-heading" className="text-[2.1rem] sm:text-[2.5rem]">{t('tools.title')}</h2>
            <p>{t('tools.intro')}</p>
          </div>
          <ul className="m-0 list-none border-b border-ln p-0">
            {TOOLS.map(({ key, href }) => (
              <li key={key} className="border-t border-ln">
                <Link href={href} className="group grid gap-x-8 gap-y-1 py-[18px] md:grid-cols-2">
                  <span className="quiet-target text-[1.4rem] font-medium leading-tight">{t(`tools.${key}.title`)}</span>
                  <span>{t(`tools.${key}.text`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <NewsletterSignup locale={locale} source="home" className="mt-[72px]" />
    </>
  );
}
