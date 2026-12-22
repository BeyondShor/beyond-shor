import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { pageMeta } from '@/lib/seo';
import {
  PQC_LAGEBILD_PUBLIC, loadLagebild, findCell, formatMonth, formatNumber, formatPercent,
  type Cell,
} from '@/lib/pqc-lagebild';
import LagebildExplorer, { type HistoryPoint } from '@/components/pqc-lagebild/LagebildExplorer';
import MatrixTable from '@/components/pqc-lagebild/MatrixTable';
import LiveConnection from '@/components/pqc-lagebild/LiveConnection';
import { Section, StackedBar, type Part } from '@/components/pqc-lagebild/charts';
import NewsletterSignup from '@/components/NewsletterSignup';

// Data arrives once a month from the pull job; re-read the directory at most hourly.
export const revalidate = 3600;

interface PageProps { params: Promise<{ locale: string }> }

export async function generateStaticParams() {
  return [{ locale: 'de' }, { locale: 'en' }];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pqcLagebild' });
  return {
    title: t('pageTitle'),
    description: t('metaDescription'),
    ...pageMeta(locale, '/pqc-lagebild', { title: t('pageTitle'), description: t('metaDescription') }),
    ...(PQC_LAGEBILD_PUBLIC ? {} : { robots: { index: false, follow: false } }),
  };
}

export default async function PqcLagebildPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('pqcLagebild');
  const { latest, history, matrix, visitors } = loadLagebild();
  const ds = latest?.data ?? null;

  // Only what the client explorer needs: EU and DE region cells, plus EU country totals.
  const explorerCells: Cell[] = ds
    ? ds.cells.filter((c) => c.sector === null && ((c.region === 'EU' || c.region === 'DE') || (c.view === 'eu' && c.category === 'all')))
    : [];
  const historyPoints: HistoryPoint[] = history.map((h) => {
    const eu = findCell(h, 'eu', 'EU');
    const de = findCell(h, 'de', 'DE');
    return {
      month: h.month,
      label: formatMonth(h.month, locale),
      eu: eu ? eu.web.pq / eu.web.reachable : null,
      de: de ? de.web.pq / de.web.reachable : null,
    };
  });

  const vMonth = visitors?.months.at(-1) ?? null;
  const groupParts: Part[] = (() => {
    if (!vMonth) return [];
    const g = vMonth.browser.groups;
    const p256 = (g['P-256'] ?? 0) + (g.prime256v1 ?? 0) + (g.secp256r1 ?? 0);
    const known = (g.X25519MLKEM768 ?? 0) + (g.X25519 ?? 0) + p256;
    const parts: Part[] = [
      { key: 'mlkem', label: 'X25519MLKEM768', value: g.X25519MLKEM768 ?? 0, fill: 'safe' },
      { key: 'x25519', label: 'X25519', value: g.X25519 ?? 0, fill: 'vul' },
      { key: 'p256', label: 'P-256', value: p256, fill: 'vul-2' },
      { key: 'other', label: t('groups.other'), value: vMonth.browser.connections - known, fill: 'vul-3' },
    ];
    return parts.filter((p) => p.value > 0);
  })();

  const total = Math.round((ds?.population.total ?? 175000) / 1000) * 1000;

  return (
    <>
      <div className="wrap pb-20 pt-11">
        <header className="grid items-end gap-x-16 gap-y-5 lg:grid-cols-2">
          <div>
            <h1 className="text-[clamp(2.6rem,6vw,4.5rem)] leading-none tracking-[-0.035em]">{t('pageTitle')}</h1>
            {ds && <p className="mt-3 text-[1.25rem]">{formatMonth(ds.month, locale)}</p>}
          </div>
          <div className="flex flex-col gap-3">
            <p>{t('intro', { n: formatNumber(total, locale) })}</p>
            <p><Link href="/pqc-lagebild/methodik" className="link inline-flex min-h-11 items-center">{t('methodLink')}</Link></p>
          </div>
        </header>

        {ds ? (
          <LagebildExplorer
            cells={explorerCells}
            providers={ds.providers ?? []}
            mail={ds.mail ?? null}
            trend={ds.trend?.cells.filter((c) => c.region === 'EU' || c.region === 'DE') ?? []}
            monthLabel={formatMonth(ds.month, locale)}
            previousMonthLabel={ds.trend ? formatMonth(ds.trend.previousMonth, locale) : null}
            history={historyPoints}
            minCell={ds.minCell}
            population={{ total: ds.population.total, reachable: ds.population.reachable }}
          />
        ) : (
          <section className="mt-12 bg-pan p-6">
            <h2 className="text-[1.75rem]">{t('noData.title')}</h2>
            <p className="mt-2">{t('noData.body')}</p>
          </section>
        )}

        <section aria-labelledby="software" className="border-t-2 border-ink py-10 md:py-14">
          <div className="grid gap-x-14 gap-y-4 pb-9 lg:grid-cols-2">
            <h2 id="software" className="scroll-mt-6 text-[2rem] sm:text-[2.25rem]">{t('matrixTitle')}</h2>
            <p>{t('matrixIntro')}</p>
          </div>
          {matrix ? (
            <>
              <MatrixTable matrix={matrix.data} locale={locale} />
              <p className="mt-7 max-w-[84ch]">{t('matrixPitfalls')}</p>
              <p className="note mt-3 max-w-[84ch]">{t('matrixNote', { month: formatMonth(matrix.data.month, locale) })}</p>
            </>
          ) : <p>{t('matrixNone')}</p>}
        </section>

        <Section id="verbindung" title={t('visitorsTitle')} intro={<p>{t('visitorsIntro')}</p>}>
          <LiveConnection />
          <h3 className="mt-9 text-[1.3rem]">{t('visitors.label')}</h3>
          {vMonth && vMonth.browser.connections > 0 ? (
            <>
              <p className="mb-4 mt-2">
                <strong className="font-bold">{formatPercent(vMonth.browser.pq / vMonth.browser.connections, locale)}</strong>{' '}
                {t('visitors.summary', { month: formatMonth(vMonth.month, locale) })}
              </p>
              <StackedBar locale={locale} total={vMonth.browser.connections} parts={groupParts} />
            </>
          ) : <p className="mt-2">{t('visitors.none')}</p>}
          <p className="note mt-4">{t('visitorsPrivacy')}</p>
        </Section>

        <Section id="methodik" title={t('methodTitle')} intro={<p>{t('introPrivacy')}</p>}>
          <p>{t('methodText')}</p>
          <p className="mt-4"><Link href="/pqc-lagebild/methodik" className="btn btn-outline">{t('methodLink')}</Link></p>
          {ds && latest && (
            <div className="mt-8 bg-pan p-6">
              <p>{t('signed', { month: formatMonth(ds.month, locale) })}</p>
              <p className="mt-3 break-words font-mono text-base">{latest.sig.slice(0, 64).match(/../g)?.join(' ')} …</p>
              <p className="mt-[18px] flex flex-wrap gap-3">
                <Link href={{ pathname: '/verify', query: { mode: 'lagebild', file: latest.file } }} className="btn">{t('sigVerifyLink')}</Link>
                <a href={`/api/pqc-lagebild/${latest.file}`} download={latest.file} className="btn btn-outline">{t('dataJson')}</a>
              </p>
              <p className="note mt-4">{t('meta.measured')}: {new Date(ds.scan.finishedAt).toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'Europe/Berlin' })}</p>
            </div>
          )}
        </Section>
      </div>
      <NewsletterSignup locale={locale} source="lagebild" />
    </>
  );
}
