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
import LagebildSignatureBadge from '@/components/pqc-lagebild/LagebildSignatureBadge';
import { SectionTitle, SegmentedBar, COLORS, type Part } from '@/components/pqc-lagebild/charts';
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
  // Same colours as the key-exchange bars in section 02.
  const groupParts: Part[] = (() => {
    if (!vMonth) return [];
    const g = vMonth.browser.groups;
    const p256 = (g['P-256'] ?? 0) + (g.prime256v1 ?? 0) + (g.secp256r1 ?? 0);
    const known = (g.X25519MLKEM768 ?? 0) + (g.X25519 ?? 0) + p256;
    return [
      { key: 'mlkem', label: 'X25519MLKEM768', value: g.X25519MLKEM768 ?? 0, color: COLORS.pq },
      { key: 'x25519', label: 'X25519', value: g.X25519 ?? 0, color: COLORS.classic },
      { key: 'p256', label: 'P-256', value: p256, color: COLORS.p256 },
      { key: 'other', label: t('groups.other'), value: vMonth.browser.connections - known, color: COLORS.other },
    ].filter((p) => p.value > 0);
  })();


  return (
    <div className="bg-[var(--color-bg-surface)]">
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-24">
        <header className="mb-12">
          <p className="mono-label text-[var(--color-primary)] mb-2">
            {'// pqc-lagebild'}{ds ? ` · ${t('asOf', { month: formatMonth(ds.month, locale) })}` : ''}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--color-text-base)]">{t('pageTitle')}</h1>
          <div className="mt-4 space-y-3">
            <p className="text-[var(--color-text-muted)] leading-relaxed">{t('intro', { n: formatNumber(Math.round((ds?.population.total ?? 175000) / 1000) * 1000, locale) })}</p>
            <p className="text-[var(--color-text-muted)] leading-relaxed">{t('introPrivacy')}</p>
          </div>
          {ds && (
            <dl className="mt-6 flex flex-wrap gap-x-6 gap-y-2 font-mono text-xs text-[var(--color-text-muted)]">
              <div><dt className="inline">{t('meta.measured')}: </dt><dd className="inline text-[var(--color-text-base)]">{new Date(ds.scan.finishedAt).toLocaleDateString(locale, { dateStyle: 'long' })}</dd></div>
              <div><dt className="inline">{t('meta.sites')}: </dt><dd className="inline text-[var(--color-text-base)]">{formatNumber(ds.population.total, locale)}</dd></div>
              <div><dt className="inline">{t('meta.reachable')}: </dt><dd className="inline text-[var(--color-text-base)]">{formatNumber(ds.population.reachable, locale)}</dd></div>
            </dl>
          )}
          {latest && (
            <div className="mt-6 max-w-xl">
              <LagebildSignatureBadge file={latest.file} sig={latest.sig} />
            </div>
          )}
          <p className="mt-6">
            <Link href="/pqc-lagebild/methodik" className="font-mono text-sm text-[var(--color-primary)] underline underline-offset-4 hover:opacity-80">
              {t('methodLink')} →
            </Link>
          </p>
        </header>

        <div className="space-y-20">
          {ds ? (
            <LagebildExplorer
              cells={explorerCells}
              providers={ds.providers ?? []}
              mail={ds.mail ?? null}
              trend={ds.trend?.cells.filter((c) => c.region === 'EU' || c.region === 'DE') ?? []}
              previousMonthLabel={ds.trend ? formatMonth(ds.trend.previousMonth, locale) : null}
              history={historyPoints}
              minCell={ds.minCell}
              population={{ total: ds.population.total, reachable: ds.population.reachable }}
            />
          ) : (
            <section className="rounded-xl border border-[var(--color-border)] p-6">
              <h2 className="text-lg font-semibold text-[var(--color-text-base)]">{t('noData.title')}</h2>
              <p className="mt-2 text-[var(--color-text-muted)] leading-relaxed">{t('noData.body')}</p>
            </section>
          )}

          <section>
            <SectionTitle label="// software" title={t('matrixTitle')}>
              <p>{t('matrixIntro')}</p>
            </SectionTitle>
            {matrix ? (
              <>
                <MatrixTable matrix={matrix.data} locale={locale} />
                <p className="mt-3 text-xs text-[var(--color-text-muted)]">{t('matrixNote', { month: formatMonth(matrix.data.month, locale) })}</p>
                <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[var(--color-text-muted)]">{t('matrixPitfalls')}</p>
              </>
            ) : (
              <p className="text-[var(--color-text-muted)]">{t('matrixNone')}</p>
            )}
          </section>

          <section>
            <SectionTitle label="// visitors" title={t('visitorsTitle')}>
              <p>{t('visitorsIntro')}</p>
            </SectionTitle>
            <div className="grid gap-6 lg:grid-cols-2">
              <LiveConnection />
              <div className="rounded-xl border border-[var(--color-border)] p-5">
                <p className="mono-label text-[var(--color-text-muted)]">{t('visitors.label')}</p>
                {vMonth && vMonth.browser.connections > 0 ? (
                  <>
                    <p className="mt-2 text-4xl font-bold tabular-nums text-[var(--color-text-base)]">{formatPercent(vMonth.browser.pq / vMonth.browser.connections, locale)}</p>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-muted)]">
                      {t('visitors.summary', { month: formatMonth(vMonth.month, locale) })}
                    </p>
                    <div className="mt-5"><SegmentedBar locale={locale} ariaLabel={t('visitors.label')} total={vMonth.browser.connections} parts={groupParts} counts={false} /></div>
                  </>
                ) : (
                  <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-muted)]">{t('visitors.none')}</p>
                )}
              </div>
            </div>
            <p className="mt-4 text-xs text-[var(--color-text-muted)]">{t('visitorsPrivacy')}</p>
          </section>

          <NewsletterSignup locale={locale} source="lagebild" />
        </div>
      </div>
    </div>
  );
}
