'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { DEADLINES, QDAY_MAX, QDAY_MIN, deadlineStatus } from '@/lib/deadlines';

/** Pick a year for Q-Day and see which published deadlines would come too late. */
export default function QDay({ timelineLink = true, currentYear }: { timelineLink?: boolean; currentYear: number }) {
  const t = useTranslations('qday');
  const locale = useLocale();
  const [year, setYear] = useState(2030);

  return (
    <section className="sec" aria-labelledby="qday-title">
      <div className="flex flex-col gap-[18px]">
        <h2 id="qday-title" className="text-[2.1rem] sm:text-[2.5rem]">{t('title')}</h2>
        <p>{t('intro')}</p>
        <label htmlFor="qday" className="font-bold">{t('label', { year: String(year) })}</label>
        <input
          id="qday"
          type="range"
          min={QDAY_MIN}
          max={QDAY_MAX}
          step={1}
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="h-11 w-full accent-ink"
        />
        <div className="note -mt-4 flex justify-between" aria-hidden="true"><span>{QDAY_MIN}</span><span>{QDAY_MAX}</span></div>
        <p className="bg-pan px-[18px] py-4" aria-live="polite">{t('affected', { years: Math.max(year - currentYear, 0) })}</p>
      </div>
      <div>
        <table className="tbl">
          <caption className="pb-2.5 text-left font-bold">{t('caption')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('colEnd')}</th>
              <th scope="col">{t('colWho')}</th>
              <th scope="col">{t('colStatus', { year: String(year) })}</th>
            </tr>
          </thead>
          <tbody>
            {DEADLINES.map((d) => {
              const status = deadlineStatus(d.year, year);
              return (
                <tr key={d.de}>
                  <th scope="row">{d.year}</th>
                  <td>{locale === 'de' ? d.de : d.en}</td>
                  <td className={`font-bold sm:whitespace-nowrap ${status === 'inTime' ? 'text-safe' : 'text-vult'}`}>{t(`status.${status}`)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {timelineLink && (
          <p className="mt-5"><Link href="/timeline" className="link inline-flex min-h-11 items-center">{t('timelineLink')}</Link></p>
        )}
      </div>
    </section>
  );
}
