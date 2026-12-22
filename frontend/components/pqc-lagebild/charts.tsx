/**
 * Small, dependency-free chart primitives for the PQC-Lagebild (plain HTML/SVG).
 * Filled blue is quantum-safe, every orange hatching is a classical algorithm, grey means
 * "no answer". The hatchings differ in direction and shape, so no value depends on colour alone.
 * Every mark has a text equivalent next to it.
 */
import type { ReactNode } from 'react';

export type Fill = 'safe' | 'vul' | 'vul-2' | 'vul-3' | 'none';
export const FILL: Record<Fill, string> = {
  safe: 'fill-safe', vul: 'fill-vul', 'vul-2': 'fill-vul-2', 'vul-3': 'fill-vul-3', none: 'fill-none-known',
};

export function Swatch({ fill }: { fill: Fill }) {
  return <span aria-hidden="true" className={`inline-block h-3.5 w-4 shrink-0 ${FILL[fill]}`} />;
}

/** Section of the report: heading and introduction on the left, data on the right. */
export function Section({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section className="sec" aria-labelledby={id}>
      <div className="flex flex-col gap-4">
        <h2 id={id} className="scroll-mt-6 text-[2rem] sm:text-[2.25rem]">{title}</h2>
        {intro}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export interface ShareRow { key: string; label: ReactNode; note?: string; value: number | null; valueLabel: string }

/** One share per line: name, bar, percentage. `strong` is the taller form for totals. */
export function ShareRows({ rows, strong = false }: { rows: ShareRow[]; strong?: boolean }) {
  return (
    <ul className="m-0 list-none p-0">
      {rows.map((r) => (
        <li
          key={r.key}
          className={`grid grid-cols-[minmax(0,1fr)_72px] items-center gap-x-4 gap-y-1.5 border-b border-ln md:grid-cols-[minmax(0,240px)_minmax(0,1fr)_72px] ${strong ? 'py-3' : 'py-1.5'}`}
        >
          <span>
            {strong ? <strong className="font-bold">{r.label}</strong> : r.label}
            {r.note && <span className={`note ${strong ? 'block' : 'ml-2'}`}>{r.note}</span>}
          </span>
          <span aria-hidden="true" className={`col-span-2 row-start-2 flex gap-0.5 md:col-span-1 md:row-start-auto ${strong ? 'h-[26px]' : 'h-3'}`}>
            {r.value != null && (
              <>
                <span className="fill-safe" style={{ width: `${r.value * 100}%` }} />
                <span className="fill-vul flex-1" />
              </>
            )}
          </span>
          <span className={`text-right ${strong ? 'text-[1.2rem] font-bold' : 'font-medium'}`}>{r.valueLabel}</span>
        </li>
      ))}
    </ul>
  );
}

export interface Part { key: string; label: string; value: number; fill: Fill }

/** One whole split into its parts, with the share of every part in the legend below. */
export function StackedBar({ parts, total, locale }: { parts: Part[]; total: number; locale: string }) {
  const nf = new Intl.NumberFormat(locale === 'de' ? 'de-DE' : 'en-US', { style: 'percent', maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const fmt = (x: number) => (x > 0 && x < 0.001 ? `< ${nf.format(0.001)}` : nf.format(x));
  const share = (p: Part) => (total ? p.value / total : 0);
  return (
    <div>
      <div aria-hidden="true" className="flex h-[26px] w-full gap-0.5">
        {parts.filter((p) => share(p) > 0.002).map((p) => <span key={p.key} className={FILL[p.fill]} style={{ width: `${share(p) * 100}%` }} />)}
      </div>
      <ul className="m-0 mt-2 flex list-none flex-wrap gap-x-6 gap-y-1 p-0 text-sm">
        {parts.map((p) => (
          <li key={p.key} className="inline-flex items-center gap-2"><Swatch fill={p.fill} />{p.label}: {fmt(share(p))}</li>
        ))}
      </ul>
    </div>
  );
}

/** Shares of classical algorithms as plain hatched bars. */
export function ClassicalRows({ rows }: { rows: { key: string; label: string; share: number; valueLabel: string }[] }) {
  return (
    <ul className="m-0 list-none p-0">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_72px] items-center gap-x-4 gap-y-1.5 border-b border-ln py-1.5 md:grid-cols-[minmax(0,240px)_minmax(0,1fr)_72px]">
          <span>{r.label}</span>
          <span aria-hidden="true" className="col-span-2 row-start-2 md:col-span-1 md:row-start-auto">
            <span className="fill-vul block h-3" style={{ width: `max(3px, ${r.share * 100}%)` }} />
          </span>
          <span className="text-right font-medium">{r.valueLabel}</span>
        </li>
      ))}
    </ul>
  );
}

/** A thousand squares, one per thousandth of all reachable sites. */
export function ThousandField({ share, label, id }: { share: number; label: string; id: string }) {
  const P = 9;
  const safe = Math.round(share * 1000);
  const full = Math.floor(safe / 10);
  const rest = safe % 10;
  const col = (rest ? full + 1 : full) * P;
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${100 * P} ${10 * P}`} className="block h-auto w-full">
      <pattern id={`${id}-s`} width={P} height={P} patternUnits="userSpaceOnUse"><rect width={7.4} height={7.4} fill="var(--safe)" /></pattern>
      <pattern id={`${id}-v`} width={P} height={P} patternUnits="userSpaceOnUse"><rect x={0.7} y={0.7} width={6} height={6} fill="none" stroke="var(--vul)" strokeWidth={1.4} /></pattern>
      <rect width={full * P} height={10 * P} fill={`url(#${id}-s)`} />
      {rest > 0 && (
        <>
          <rect x={full * P} width={P} height={rest * P} fill={`url(#${id}-s)`} />
          <rect x={full * P} y={rest * P} width={P} height={(10 - rest) * P} fill={`url(#${id}-v)`} />
        </>
      )}
      <rect x={col} width={100 * P - col} height={10 * P} fill={`url(#${id}-v)`} />
    </svg>
  );
}

export interface LineSeries { key: string; label: string; dashed?: boolean; points: (number | null)[] }

/** Quantum-safe share over the months (0..1), labelled at the end of each line. Needs at least two months. */
export function LineChart({ series, xLabels, locale, ariaLabel }: { series: LineSeries[]; xLabels: string[]; locale: string; ariaLabel: string }) {
  const W = 760;
  const H = 260;
  const pad = { l: 52, r: 96, t: 14, b: 34 };
  const fmt = new Intl.NumberFormat(locale === 'de' ? 'de-DE' : 'en-US', { style: 'percent', maximumFractionDigits: 0 });
  const ys = series.flatMap((s) => s.points.filter((y): y is number => y != null));
  const max = Math.min(1, Math.max(0.1, Math.ceil((Math.max(...ys, 0) + 0.05) * 10) / 10));
  const x = (i: number) => pad.l + (xLabels.length === 1 ? 0 : (i / (xLabels.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={ariaLabel} fill="var(--ink)" fontSize={15}>
      {[0, max / 2, max].map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--ln)" />
          <text x={pad.l - 8} y={y(v) + 5} textAnchor="end">{fmt.format(v)}</text>
        </g>
      ))}
      {xLabels.map((l, i) => (
        <text key={l} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === xLabels.length - 1 ? 'end' : 'middle'}>{l}</text>
      ))}
      {series.map((s) => {
        const last = s.points.at(-1);
        return (
          <g key={s.key}>
            <polyline
              points={s.points.flatMap((p, i) => (p == null ? [] : [`${x(i)},${y(p)}`])).join(' ')}
              fill="none" stroke="var(--safe)" strokeWidth={3} strokeDasharray={s.dashed ? '8 5' : undefined}
            />
            {s.points.map((p, i) => p != null && (
              <rect key={i} x={x(i) - 5} y={y(p) - 5} width={10} height={10} fill="var(--safe)"><title>{`${s.label}, ${xLabels[i]}: ${fmt.format(p)}`}</title></rect>
            ))}
            {last != null && <text x={x(s.points.length - 1) + 12} y={y(last) + 5} fontWeight={700}>{s.label}</text>}
          </g>
        );
      })}
    </svg>
  );
}
