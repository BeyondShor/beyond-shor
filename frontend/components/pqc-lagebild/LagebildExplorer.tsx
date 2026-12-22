'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { Cell, MailMeta, ProviderRanking, TrendCell, View } from '@/lib/pqc-lagebild';
import { ClassicalRows, LineChart, Section, ShareRows, StackedBar, Swatch, ThousandField, type Part } from './charts';

export interface HistoryPoint { month: string; label: string; eu: number | null; de: number | null }

interface Props {
  cells: Cell[];          // EU and DE region cells per category + EU country totals
  providers: ProviderRanking[];
  mail: MailMeta | null;
  trend: TrendCell[];
  monthLabel: string;
  previousMonthLabel: string | null;
  history: HistoryPoint[];
  minCell: number;
  population: { total: number; reachable: number };
}

const CATS = ['all', 'corporations', 'other', 'institutions', 'kritis'] as const;
const HOSTING = ['cdn', 'other', 'cloud'] as const;
// IANA DNSSEC algorithm numbers (all assigned signing algorithms)
const DNSSEC_NAMES: Record<string, string> = {
  '1': 'RSA/MD5', '3': 'DSA/SHA-1', '5': 'RSA/SHA-1', '6': 'DSA/SHA-1', '7': 'RSA/SHA-1',
  '8': 'RSA/SHA-256', '10': 'RSA/SHA-512', '12': 'GOST R 34.10-2001',
  '13': 'ECDSA P-256', '14': 'ECDSA P-384', '15': 'Ed25519', '16': 'Ed448',
  '17': 'SM2/SM3', '23': 'GOST R 34.10-2012',
};

const sum = (o: Record<string, number> | undefined) => Object.values(o ?? {}).reduce((a, b) => a + b, 0);
const share = (a: number | null | undefined, b: number | null | undefined) => (a == null || !b ? null : a / b);

function dnssecEntries(algorithms: Record<string, number>): [string, number][] {
  const merged: Record<string, number> = {};
  for (const [a, n] of Object.entries(algorithms)) {
    const name = DNSSEC_NAMES[a] ?? `#${a}`;
    merged[name] = (merged[name] ?? 0) + n;
  }
  return Object.entries(merged);
}

export default function LagebildExplorer({ cells, providers, mail, trend, monthLabel, previousMonthLabel, history, minCell, population }: Props) {
  const t = useTranslations('pqcLagebild');
  const locale = useLocale();
  // German readers care about Germany first, everyone else about the EU.
  const [view, setView] = useState<View>(locale === 'de' ? 'de' : 'eu');
  const region = view === 'de' ? 'DE' : 'EU';

  const loc = locale === 'de' ? 'de-DE' : 'en-US';
  const nf = new Intl.NumberFormat(loc);
  const pf = (x: number | null, digits = 0) => {
    if (x == null || Number.isNaN(x)) return '–';
    const f = new Intl.NumberFormat(loc, { style: 'percent', maximumFractionDigits: digits, minimumFractionDigits: digits });
    return digits && x > 0 && x < 0.001 ? `< ${f.format(0.001)}` : f.format(x);
  };
  const sites = (n: number) => t('sites', { n: nf.format(n) });
  const find = (v: View, r: string, category: string = 'all') =>
    cells.find((c) => c.view === v && c.region === r && c.category === category && c.sector === null) ?? null;
  const regionNames = new Intl.DisplayNames([loc], { type: 'region' });

  const main = find(view, region);
  const ranking = providers.find((p) => p.view === view && p.region === region) ?? null;

  // Reconcile the view with the total in the page header: the EU view holds every site from the
  // uniform sources, the remainder comes only from German directories and belongs to the DE view.
  const split = (() => {
    const eu = find('eu', 'EU'), de = find('de', 'DE'), euDe = find('eu', 'DE');
    if (!eu || !de || !euDe) return null;
    const extra = population.total - eu.n;
    if (extra < 0 || de.n - euDe.n !== extra) return null;
    return { extra, extraReachable: population.reachable - eu.web.reachable, fromEu: euDe.n };
  })();

  const groupParts = (c: Cell): Part[] => {
    const g = c.web.groups;
    const known = ['X25519MLKEM768', 'X25519', 'P-256'];
    const other = Object.entries(g).filter(([k]) => !known.includes(k)).reduce((a, [, v]) => a + v, 0);
    return [
      { key: 'mlkem', label: 'X25519MLKEM768', value: g.X25519MLKEM768 ?? 0, fill: 'safe' },
      { key: 'x25519', label: 'X25519', value: g.X25519 ?? 0, fill: 'vul' },
      { key: 'p256', label: 'P-256', value: g['P-256'] ?? 0, fill: 'vul-2' },
      { key: 'other', label: t('groups.other'), value: other, fill: 'vul-3' },
    ];
  };

  const signatureRows = (entries: [string, number][]) => {
    const total = entries.reduce((a, [, n]) => a + n, 0);
    return entries.filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([name, n]) => ({
      key: name,
      label: name.replace(/-other$/, `, ${t('sigVariantOther')}`),
      share: n / total,
      valueLabel: pf(n / total, 1),
    }));
  };

  const viewSwitch = (
    <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-3">
      <div role="group" aria-label={t('viewLabel')} className="flex">
        {(['de', 'eu'] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v)}
            className={`min-h-12 border-2 border-ink px-6 font-medium hover:underline hover:underline-offset-4 ${v === 'eu' ? 'border-l-0' : ''} ${view === v ? 'bg-ink text-bg-base' : ''}`}
          >
            {t(`view.${v}`)}
          </button>
        ))}
      </div>
      <p className="note max-w-[70ch] flex-1 basis-72">{t(`viewNote.${view}`)}</p>
    </div>
  );

  if (!main) return <>{viewSwitch}<p className="py-10">{t('noCell', { min: minCell })}</p></>;

  const web = main.web;
  const pqShare = web.pq / web.reachable;
  const cdnPq = main.pqByHosting.cdn ?? (main.hosting.cdn === 0 ? 0 : null);
  const selfPq = cdnPq == null ? null : share(web.pq - cdnPq, web.reachable - main.hosting.cdn);

  const hostingCount = (h: (typeof HOSTING)[number]) => (h === 'other' ? main.hosting.other + main.hosting.unknown : main.hosting[h]);
  const hostingPq = (h: (typeof HOSTING)[number]) =>
    (h === 'other' ? (main.pqByHosting.other ?? 0) + (main.pqByHosting.unknown ?? 0) : main.pqByHosting[h]);

  const m = main.mail;
  const mailRows = mail?.reliable ? (ranking?.mail ?? []) : [];
  // Only domains whose provider is among the measured largest ones count here.
  const mailMeasured = m ? m.withMx - (m.errors?.['not-measured'] ?? 0) : 0;

  const trendRows = CATS.flatMap((c) => trend.find((x) => x.view === view && x.region === region && x.category === c) ?? []);
  const countries = cells
    .filter((c) => c.view === 'eu' && c.region !== 'EU' && c.category === 'all' && c.sector === null)
    .sort((a, b) => b.web.pq / b.web.reachable - a.web.pq / a.web.reachable);

  const jumps = [
    ['verfahren', t('jump.groups')], ['hosting', t('jump.hosting')],
    ...(mail ? [['mail', t('jump.mail')]] : []),
    ['signaturen', t('jump.signatures')], ['entwicklung', t('trendTitle')],
    ...(view === 'eu' ? [['laender', t('jump.countries')]] : []),
    ['software', t('jump.software')], ['verbindung', t('visitorsTitle')], ['methodik', t('jump.method')],
  ];

  return (
    <>
      {viewSwitch}

      <nav aria-label={t('jump.label')} className="mb-12 mt-7 border-y border-ln">
        <ul className="m-0 flex list-none flex-wrap gap-x-6 p-0">
          {jumps.map(([id, label]) => (
            <li key={id}><a href={`#${id}`} className="quiet inline-flex min-h-12 items-center">{label}</a></li>
          ))}
        </ul>
      </nav>

      <section aria-labelledby="ueberblick" className="pb-16">
        <h2 id="ueberblick" className="max-w-[24ch] text-[clamp(1.9rem,4vw,3rem)]">{t(`headline.${view}`, { share: pf(pqShare) })}</h2>
        <div className="mt-7"><ThousandField id="field" share={pqShare} label={t('field.aria', { n: Math.round(pqShare * 1000) })} /></div>
        <p className="mt-3 flex flex-wrap gap-x-7 gap-y-1 text-sm">
          <span>{t('field.caption', { pq: nf.format(web.pq), reachable: nf.format(web.reachable) })}</span>
          <span className="inline-flex items-center gap-2"><Swatch fill="safe" />{t('field.safe')}</span>
          <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="h-3.5 w-3.5 border-[3px] border-vul" />{t('field.classical')}</span>
        </p>
        <ul className="m-0 mt-10 grid list-none gap-x-8 gap-y-7 p-0 md:grid-cols-3">
          {[
            { key: 'self', value: pf(selfPq) },
            { key: 'tls13', value: pf(share(web.tls13, web.reachable)) },
            { key: 'cert', value: pf(share(web.cert.pq, web.reachable), web.cert.pq ? 1 : 0) },
          ].map(({ key, value }) => (
            <li key={key} className="border-t-2 border-ink pt-3">
              <span className="block text-[2.9rem] font-medium leading-[1.05] tracking-[-0.03em]">{value}</span>
              <strong className="mt-1.5 block font-bold">{t(`kpi.${key}`)}</strong>
              <span className="note">{t(`kpi.${key}Sub`)}</span>
            </li>
          ))}
        </ul>
        <p className="note mt-7 max-w-[84ch]">
          {split
            ? t(`overviewSplit.${view}`, {
              n: nf.format(main.n), total: nf.format(population.total), reachable: nf.format(web.reachable),
              extra: nf.format(split.extra), extraReachable: nf.format(split.extraReachable), fromEu: nf.format(split.fromEu),
            })
            : t('overviewIntro', { reachable: nf.format(web.reachable), n: nf.format(main.n) })}
        </p>
      </section>

      {web.groups && (
        <Section id="verfahren" title={t('groupsTitle')} intro={<><p>{t('groupsIntro')}</p><p>{t('groupsNote')}</p></>}>
          <ul className="m-0 list-none p-0">
            {CATS.map((c) => {
              const cc = find(view, region, c);
              if (!cc?.web.groups) return null;
              return (
                <li key={c} className="border-b border-ln py-4 first:pt-0">
                  <p className="mb-2 flex justify-between gap-4">
                    <span>{t(`category.${c}`)}<span className="note ml-2">{sites(cc.web.reachable)}</span></span>
                    <strong className="font-bold">{pf(cc.web.pq / cc.web.reachable)}</strong>
                  </p>
                  <StackedBar locale={locale} total={cc.web.reachable} parts={groupParts(cc)} />
                </li>
              );
            })}
          </ul>
          <dl className="m-0 mt-7">
            {[
              { key: 'capable', n: web.pqCapable - web.pq },
              { key: 'pure', n: web.pqPure },
              { key: 'tls13', n: web.tls13 },
            ].map(({ key, n }) => (
              <div key={key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 border-b border-ln py-3">
                <dt className="font-bold">{t(`groups.${key}`)}</dt>
                <dd className="m-0 text-right font-bold">{pf(share(n, web.reachable), 1)}</dd>
                <dd className="note col-span-2 m-0 max-w-[62ch]">{sites(n)}. {t(`groups.${key}Note`)}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      <Section id="hosting" title={t('hostingTitle')} intro={<p>{t('hostingIntro')}</p>}>
        {HOSTING.map((h) => {
          const n = hostingCount(h);
          const pq = hostingPq(h);
          if (!n || pq == null) return null;
          const list = ranking?.web.filter((e) => e.hosting === h) ?? [];
          return (
            <div key={h} className="pb-9 last:pb-0">
              <ShareRows strong rows={[{
                key: h, label: t(`hosting.${h}`), value: pq / n, valueLabel: pf(pq / n),
                note: t('hostingRow', { n: nf.format(n), share: pf(share(n, web.reachable)) }),
              }]} />
              <ShareRows rows={list.map((e) => ({ key: e.name, label: e.name, note: nf.format(e.n), value: share(e.pq, e.n), valueLabel: pf(share(e.pq, e.n)) }))} />
            </div>
          );
        })}
      </Section>

      {mail !== null && (
        <Section id="mail" title={t('mailTitle')} intro={(
          <>
            <p>{t('mailIntro')}</p>
            {mailRows.length > 0 && m && <p>{t('mailScope', { measured: String(mail.measured), covered: pf(share(mailMeasured, m.withMx)) })}</p>}
          </>
        )}>
          {mailRows.length > 0 && m ? (
            <>
              <p className="mb-2.5"><strong className="font-bold">{t('mailBarLabel')}</strong><span className="note ml-2">{t('domains', { n: nf.format(mailMeasured) })}</span></p>
              <StackedBar locale={locale} total={mailMeasured} parts={[
                { key: 'pq', label: t('mailParts.pq'), value: m.pq, fill: 'safe' },
                { key: 'classic', label: t('mailParts.classic'), value: m.answered - m.pq, fill: 'vul' },
                { key: 'unreachable', label: t('mailParts.unreachable'), value: Math.max(0, mailMeasured - m.answered), fill: 'none' },
              ]} />
              <table className="tbl stack-table mt-7">
                <thead>
                  <tr>
                    <th scope="col">{t('mailTable.provider')}</th>
                    <th scope="col">{t('mailTable.domains')}</th>
                    <th scope="col">{t('mailTable.result')}</th>
                  </tr>
                </thead>
                <tbody>
                  {mailRows.map((e) => (
                    <tr key={e.name}>
                      <th scope="row">{e.name}</th>
                      <td data-label={t('mailTable.domains')}>{pf(share(e.n, mailMeasured), 1)}<span className="note ml-2">{nf.format(e.n)}</span></td>
                      <td data-label={t('mailTable.result')}>
                        <span className="inline-flex items-center gap-2">
                          <Swatch fill={e.answered === 0 ? 'none' : e.pq === e.answered ? 'safe' : 'vul'} />
                          {e.answered === 0 ? t('mailTable.unreachable') : (e.group ?? (e.pq === e.answered ? 'ML-KEM' : t('matrix.classic')))}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="note mt-3.5">{t('mailTableNote')}</p>
            </>
          ) : <p>{t('mailNone')}</p>}
        </Section>
      )}

      <Section id="signaturen" title={t('sigTitle')} intro={<><p>{t('sigIntro')}</p><p>{t('sigOutlook')}</p></>}>
        <div className="flex flex-col gap-9">
          {sum(web.certKeys) > 0 && (
            <div>
              <h3 className="text-[1.3rem]">{t('sigKeysTitle')}</h3>
              <p className="note mb-2.5 mt-1">{t('sigKeysNote')} {sites(sum(web.certKeys))}.</p>
              <ClassicalRows rows={signatureRows(Object.entries(web.certKeys))} />
            </div>
          )}
          {sum(web.certSigs) > 0 && (
            <div>
              <h3 className="text-[1.3rem]">{t('sigCaTitle')}</h3>
              <p className="note mb-2.5 mt-1">{t('sigCaNote')}</p>
              <ClassicalRows rows={signatureRows(Object.entries(web.certSigs))} />
            </div>
          )}
          <div>
            <h3 className="text-[1.3rem]">{t('sigDnssecTitle')}</h3>
            {main.dns ? (
              <>
                <p className="note mb-2.5 mt-1">{t('sigDnssecNote', { n: nf.format(main.dns.signed), of: nf.format(main.dns.answered), signed: pf(share(main.dns.signed, main.dns.answered), 1) })}</p>
                <ClassicalRows rows={signatureRows(dnssecEntries(main.dns.algorithms))} />
              </>
            ) : <p className="note mt-1">{t('kpi.tooFew')}</p>}
          </div>
        </div>
      </Section>

      <Section id="entwicklung" title={previousMonthLabel ? t('trendSince', { prev: previousMonthLabel }) : t('trendTitle')} intro={<p>{t(previousMonthLabel ? 'trendIntro' : 'trendNone')}</p>}>
        {trendRows.length > 0 && previousMonthLabel && (
          <table className="tbl stack-table">
            <thead>
              <tr>
                <th scope="col">{t('trendTable.category')}</th>
                <th scope="col">{previousMonthLabel}</th>
                <th scope="col">{monthLabel}</th>
                <th scope="col">{t('trendTable.on')}</th>
                <th scope="col">{t('trendTable.off')}</th>
              </tr>
            </thead>
            <tbody>
              {trendRows.map((x) => (
                <tr key={x.category}>
                  <th scope="row">{t(`category.${x.category}`)}<span className="note block font-normal">{sites(x.n)}</span></th>
                  <td data-label={previousMonthLabel}>{pf(x.pqBefore / x.n, 1)}</td>
                  <td data-label={monthLabel} className="font-bold">{pf(x.pqNow / x.n, 1)}</td>
                  <td data-label={t('trendTable.on')}>{nf.format(x.switchedOn)}</td>
                  <td data-label={t('trendTable.off')}>{nf.format(x.switchedOff)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {history.length >= 2 && (
          <div className="mt-9">
            <LineChart
              locale={locale}
              ariaLabel={t('historyAria')}
              xLabels={history.map((h) => h.label)}
              series={[
                { key: 'eu', label: 'EU', points: history.map((h) => h.eu) },
                { key: 'de', label: locale === 'de' ? 'DE' : 'Germany', dashed: true, points: history.map((h) => h.de) },
              ]}
            />
          </div>
        )}
      </Section>

      {view === 'eu' && (
        <Section id="laender" title={t('countriesTitle')} intro={<p>{t('countriesIntro')}</p>}>
          {countries.length > 0 ? (
            <ShareRows rows={countries.map((c) => ({
              key: c.region,
              label: c.region === 'DE' ? <strong className="font-bold">{regionNames.of(c.region)}</strong> : (regionNames.of(c.region) ?? c.region),
              note: nf.format(c.web.reachable),
              value: share(c.web.pq, c.web.reachable),
              valueLabel: pf(share(c.web.pq, c.web.reachable)),
            }))} />
          ) : <p>{t('empty')}</p>}
        </Section>
      )}
    </>
  );
}
