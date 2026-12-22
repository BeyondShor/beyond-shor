'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { TimelineCategory, TimelineEvent } from '@/lib/parseTimeline';

const CATEGORIES: TimelineCategory[] = ['HISTORY', 'STANDARD', 'HARDWARE', 'REGULATION', 'ESTIMATE', 'INDUSTRY'];

/** All events, newest relevant part first in reach: jump links per decade, filter by topic. */
export default function Timeline({ events, currentYear }: { events: TimelineEvent[]; currentYear: number }) {
  const t = useTranslations('timeline');
  const [category, setCategory] = useState<TimelineCategory | null>(null);

  const years = useMemo(() => {
    const groups = new Map<number, TimelineEvent[]>();
    for (const e of events) {
      if (category && e.category !== category) continue;
      const year = Number(e.label.replace('~', '').slice(0, 4));
      groups.set(year, [...(groups.get(year) ?? []), e]);
    }
    return [...groups];
  }, [events, category]);
  const nextYear = years.find(([year]) => year >= currentYear)?.[0];

  return (
    <div>
      <div role="group" aria-label={t('filter')} className="flex flex-wrap gap-2">
        {[null, ...CATEGORIES].map((c) => (
          <button
            key={c ?? 'all'}
            type="button"
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
            className={`min-h-11 border-2 border-ink px-4 ${category === c ? 'bg-ink text-bg-base' : 'hover:underline'}`}
          >
            {c ? t(`category.${c}`) : t('all')}
          </button>
        ))}
      </div>
      {nextYear && (
        <p className="mt-5"><a href={`#y${nextYear}`} className="link inline-flex min-h-11 items-center">{t('jumpToday', { year: String(nextYear) })}</a></p>
      )}

      <ol className="m-0 mt-6 list-none p-0">
        {years.map(([year, list]) => (
          <li key={year} id={`y${year}`} className="grid scroll-mt-4 gap-x-12 border-t-2 border-ink py-6 md:grid-cols-[180px_minmax(0,1fr)]">
            <h2 className={`text-[2.1rem] ${year < currentYear ? 'text-mut' : ''}`}>{year}</h2>
            <ul className="m-0 list-none p-0">
              {list.map((e, i) => {
                const detail = e.label.startsWith('~') ? t('approx') : e.label.match(/\(([^)]+)\)/)?.[1];
                return (
                  <li key={`${e.title}-${i}`} className={`py-4 ${i ? 'border-t border-ln' : 'md:pt-1'}`}>
                    <h3 className="text-[1.35rem] leading-tight">{e.title}</h3>
                    <p className="note mt-1">{[detail, t(`category.${e.category}`)].filter(Boolean).join(', ')}</p>
                    <p className="mt-2 max-w-[68ch]">{e.desc}</p>
                    {e.caveat && <p className="note mt-3 max-w-[72ch] bg-pan px-4 py-3">{e.caveat}</p>}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
