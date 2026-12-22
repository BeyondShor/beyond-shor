import { getTranslations } from 'next-intl/server';
import ByteField from './ByteField';

const STEPS = [
  { who: 'Alice', key: 'keygen', name: 'ek', bytes: 1184 },
  { who: 'Bob', key: 'encaps', name: 'c', bytes: 1088 },
  { who: 'Alice', key: 'decaps', name: 'K', bytes: 32 },
] as const;

/** ML-KEM-768 in three steps, with everything sent drawn to scale. */
export default async function MlKemFlow() {
  const t = await getTranslations('mlkemFlow');
  return (
    <figure className="m-0">
      <ol className="m-0 list-none border-b border-ln p-0" aria-label={t('aria')}>
        {STEPS.map((s) => {
          const label = t('bytes', { name: s.name, n: s.bytes });
          return (
            <li key={s.key} className="m-0 grid grid-cols-[64px_minmax(0,1fr)] gap-x-[18px] border-t border-ln p-0 py-3.5 sm:grid-cols-[92px_minmax(0,1fr)]">
              <strong className="font-bold">{s.who}</strong>
              <div>
                <p className="m-0">{t.rich(s.key, { k: (c) => <em>{c}</em> })}</p>
                <ByteField id={`flow-${s.key}`} bytes={s.bytes} perRow={80} pitch={5} kind="safe" label={label} className="mt-2.5" />
                <p className="note m-0 mt-1.5" aria-hidden="true">{label}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <figcaption className="note mt-3">{t('caption')}</figcaption>
    </figure>
  );
}
