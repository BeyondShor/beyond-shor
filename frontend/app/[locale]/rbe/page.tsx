import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import RbePlayground from '@/components/RbePlayground';
import { PARAMS, derive } from '@/lib/rbe/params';
import PageHeader from '@/components/design/PageHeader';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateStaticParams() {
  return [{ locale: 'de' }, { locale: 'en' }];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'rbe' });

  return {
    title: t('pageTitle'),
    description: t('metaDescription'),
    ...pageMeta(locale, '/rbe', { title: t('pageTitle'), description: t('metaDescription') }),
  };
}

// ── Parameter table data ──────────────────────────────────────────────────────

const PARAM_ROWS = ['construction', 'q', 'nR', 'n', 'd', 'l', 'N', 'ct'] as const;

type ParamKey = typeof PARAM_ROWS[number];

const DERIVED = derive(PARAMS);

// Demo values come straight from the parameters the code uses, so table and code cannot drift apart
const demoValues = (locale: string) => ({
  q:   PARAMS.q.toLocaleString(locale === 'de' ? 'de-DE' : 'en-US'),
  nR:  PARAMS.nR,
  n:   PARAMS.n,
  d:   DERIVED.d,
  m:   DERIVED.m,
  l:   PARAMS.ell,
  ids: 2 ** PARAMS.ell,
  N:   PARAMS.nMax,
  kib: Math.round(((DERIVED.width + PARAMS.k) * PARAMS.nR * Math.ceil(Math.log2(PARAMS.q))) / 8 / 1024),
});

const IMPL_NOTES = ['impl1', 'impl2', 'impl3', 'impl4', 'impl5', 'impl6'] as const;

// ── Page ──────────────────────────────────────────────────────────────────────

export default async function RbePage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: 'rbe' });

  return (
    <div className="wrap pb-20 pt-11">
      <PageHeader title={t('pageTitle')}>
        <p>{t('intro')}</p>
        <p className="note">{t('devBadge')}</p>
        <p><Link href={{ pathname: '/playground', hash: 'pki' }} className="link inline-flex min-h-11 items-center">{t('backToPki')}</Link></p>
      </PageHeader>

      <div className="border-t-2 border-ink pt-9"><RbePlayground /></div>

      <section className="mt-16 border-t-2 border-ink pt-9">
        <h2 className="text-[2.1rem]">{t('paramsTitle')}</h2>
        <p className="mt-3 max-w-[72ch]">
          {t('paramsSubtitle')}{' '}
          <a href="https://eprint.iacr.org/2026/628" target="_blank" rel="noopener noreferrer" className="link">{t('paperLinkText')}</a>
        </p>
        <table className="tbl stack-table mt-6">
          <thead>
            <tr>
              <th scope="col" className="w-[24%]">{t('paramColName')}</th>
              <th scope="col" className="w-[18%]">{t('paramColDemo')}</th>
              <th scope="col" className="w-[18%]">{t('paramColPaper')}</th>
              <th scope="col">{t('paramColExplain')}</th>
            </tr>
          </thead>
          <tbody>
            {PARAM_ROWS.map((key: ParamKey) => (
              <tr key={key}>
                <th scope="row">{t(`param_${key}_name` as Parameters<typeof t>[0])}</th>
                <td data-label={t('paramColDemo')}>{t(`param_${key}_demo` as Parameters<typeof t>[0], demoValues(locale))}</td>
                <td data-label={t('paramColPaper')}>{t(`param_${key}_paper` as Parameters<typeof t>[0])}</td>
                <td data-label={t('paramColExplain')}>{t(`param_${key}_explain` as Parameters<typeof t>[0])}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-5 max-w-[84ch] bg-pan p-5">{t('securityNote')}</p>
      </section>

      <section className="mt-14">
        <h2 className="text-[1.5rem]">{t('implTitle')}</h2>
        <ul className="mt-4 max-w-[72ch] list-disc space-y-3 pl-5">
          {IMPL_NOTES.map((key) => <li key={key}>{t(key, { l: PARAMS.ell })}</li>)}
        </ul>
      </section>
    </div>
  );
}
