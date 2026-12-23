'use client';

// Small building blocks shared by the PKI playground sections.
import type { ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { CheckStatus } from '@/lib/pki/validate';

/** Topics of the article series; the slug differs per locale. */
export type ArticleTopic = 'pki' | 'mldsa' | 'hybrid' | 'rootCa' | 'curves';
export interface ArticleRef { topic: ArticleTopic; slug: string; title: string }

export function useFormat() {
  const locale = useLocale();
  const nf = new Intl.NumberFormat(locale === 'de' ? 'de-DE' : 'en-US');
  const df = new Intl.DateTimeFormat(locale === 'de' ? 'de-DE' : 'en-US', { dateStyle: 'medium', timeZone: 'UTC' });
  return {
    n: (v: number) => nf.format(Math.round(v)),
    bytes: (v: number) => `${nf.format(Math.round(v))} B`,
    ms: (v: number) => (v >= 1000 ? `${(v / 1000).toLocaleString(locale, { maximumFractionDigits: 2 })} s`
      : `${v.toLocaleString(locale, { maximumFractionDigits: v >= 100 ? 0 : v >= 10 ? 1 : 2 })} ms`),
    date: (d: Date | string) => df.format(typeof d === 'string' ? new Date(d) : d),
    locale,
  };
}

export function Section({ id, number, title, intro, children, aside }: {
  id?: string; number: string; title: string; intro?: ReactNode; children: ReactNode; aside?: ReactNode;
}) {
  return (
    <section id={id} className="flex scroll-mt-24 flex-col gap-5 border-t-2 border-ink pt-7" aria-labelledby={id ? `${id}-title` : undefined}>
      <div>
        <h2 id={id ? `${id}-title` : undefined} className="text-[1.6rem]"><span className="mr-3 text-mut">{number}</span>{title}</h2>
        {intro && <div className="mt-2 max-w-[78ch]">{intro}</div>}
      </div>
      {children}
      {aside}
    </section>
  );
}

export function Badge({ children, tone = 'neutral', title }: {
  children: ReactNode; tone?: 'neutral' | 'primary' | 'safe' | 'warn' | 'danger' | 'violet'; title?: string;
}) {
  const cls = {
    neutral: 'border-[var(--color-border)] text-[var(--color-text-muted)]',
    primary: 'border-[var(--color-primary)]/40 text-[var(--color-primary)] bg-pan',
    safe: 'border-safe text-safe bg-pan',
    warn: '!border-warn text-warn bg-pan',
    danger: '!border-vult text-vult bg-pan',
    violet: 'border-ink text-ink bg-pan',
  }[tone];
  return <span title={title} className={`inline-flex items-center border px-1.5 py-0.5 text-xs leading-tight ${cls}`}>{children}</span>;
}

export function StatusIcon({ status }: { status: CheckStatus | 'ok' | 'no' }) {
  const map = {
    pass: ['✓', 'text-safe'], ok: ['✓', 'text-safe'],
    fail: ['✗', 'text-vult'], no: ['✗', 'text-vult'],
    warn: ['!', 'text-warn'], skip: ['–', 'text-[var(--color-text-muted)]'],
  } as const;
  const [g, c] = map[status];
  return <span aria-hidden="true" className={`inline-block w-4 text-center font-bold ${c}`}>{g}</span>;
}

export function Verdict({ ok, children }: { ok: boolean; children?: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 border px-2 py-0.5 text-xs ${ok
      ? 'border-safe bg-pan text-safe' : 'border-vul bg-pan text-vult'}`}>
      {ok ? '✓' : '✗'} {children}
    </span>
  );
}

export function Button({ onClick, disabled, children, tone = 'primary', busy }: {
  onClick: () => void; disabled?: boolean; children: ReactNode; tone?: 'primary' | 'ghost' | 'danger'; busy?: boolean;
}) {
  const cls = {
    primary: '',
    ghost: 'btn-outline',
    danger: 'btn-outline !border-vult !text-vult',
  }[tone];
  return (
    <button type="button" onClick={onClick} disabled={disabled || busy}
      className={`btn gap-2 ${cls}`}>
      {busy && <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Toggle({ on, onChange, children, tone = 'primary' }: {
  on: boolean; onChange: (v: boolean) => void; children: ReactNode; tone?: 'primary' | 'danger';
}) {
  const active = tone === 'danger' ? 'border-vult text-vult bg-pan' : 'border-ink bg-ink text-bg-base';
  return (
    <button type="button" aria-pressed={on} onClick={() => onChange(!on)}
      className={`min-h-11 border-2 px-3.5 ${on ? active
        : 'border-ln hover:border-ink'}`}>
      {children}
    </button>
  );
}

export function Collapsible({ summary, children, defaultOpen = false }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group border border-[var(--color-glass-border)] ">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 min-h-12 px-4 hover:underline hover:underline-offset-4">
        <span className="min-w-0">{summary}</span>
        <span aria-hidden="true" className="transition-transform group-open:rotate-45">+</span>
      </summary>
      <div className="border-t border-[var(--color-glass-border)] px-3 py-3">{children}</div>
    </details>
  );
}

/** "More in the article" link, shown only for published articles. */
export function ArticleHint({ topic, articles }: { topic: ArticleTopic; articles: ArticleRef[] }) {
  const t = useTranslations('pkiLab');
  const a = articles.find((x) => x.topic === topic);
  if (!a) return null;
  return (
    <p className="text-xs text-[var(--color-text-muted)]">
      {t('moreInArticle')}{' '}
      <Link href={{ pathname: '/blog/[slug]', params: { slug: a.slug } }} className="text-[var(--color-primary)] hover:underline">
        {a.title}
      </Link>
    </p>
  );
}

export function Note({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'warn' | 'danger' | 'safe' }) {
  const cls = {
    neutral: 'border-[var(--color-glass-border)]  text-[var(--color-text-muted)]',
    warn: 'border-warn bg-pan text-warn',
    danger: 'border-vul bg-pan text-vult',
    safe: 'border-safe bg-pan text-safe',
  }[tone];
  return <div className={` border px-3 py-2.5 text-sm leading-relaxed ${cls}`}>{children}</div>;
}

/** Horizontal bar with an optional limit marker. */
export function BudgetBar({ value, limit, max, label, limitLabel }: { value: number; limit?: number; max: number; label: string; limitLabel?: string }) {
  const pct = Math.min(100, (value / max) * 100);
  const lim = limit !== undefined ? Math.min(100, (limit / max) * 100) : undefined;
  const over = limit !== undefined && value > limit;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between gap-3 text-xs">
        <span className="text-[var(--color-text-muted)]">{label}</span>
        <span className={over ? 'text-vult' : 'text-[var(--color-text-base)]'}>{limitLabel}</span>
      </div>
      <div className="relative h-3 bg-[var(--color-bg-base)] border border-[var(--color-border-dim)]" role="presentation">
        <div className={`absolute inset-y-0 left-0 ${over ? 'bg-vul' : 'bg-[var(--color-primary)]/60'}`} style={{ width: `${pct}%` }} />
        {lim !== undefined && <div className="absolute inset-y-[-3px] w-0.5 bg-warn" style={{ left: `${lim}%` }} />}
      </div>
    </div>
  );
}
