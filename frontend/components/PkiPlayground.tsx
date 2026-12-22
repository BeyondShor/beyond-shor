'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

// Each PKI demo is a page of its own plus the article that explains it.
// New demos get an entry here and their texts under `pkiPlayground.demos.<key>`.
const DEMOS = [
  { key: 'pki', demo: { pathname: '/pki' }, slug: 'pki' },
  { key: 'rbe', demo: { pathname: '/rbe' }, slug: 'rbe' },
] as const;

export default function PkiPlayground({ publishedSlugs }: { publishedSlugs: string[] }) {
  const t = useTranslations('pkiPlayground');

  return (
    <div>
      <h2 className="text-[2.1rem]">{t('title')}</h2>
      <p className="mt-3 max-w-[72ch]">{t('intro')}</p>

      <ul className="m-0 mt-7 list-none border-t-2 border-ink p-0">
        {DEMOS.map(({ key, demo, slug }) => (
          <li key={key} className="grid gap-x-14 gap-y-3 border-b border-ln py-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div>
              <h3 className="text-[1.5rem]">{t(`demos.${key}.title`)}</h3>
              <p className="note mt-1">{t(`demos.${key}.badge`)}, {t(`demos.${key}.meta`)}</p>
              <p className="mt-2 max-w-[68ch]">{t(`demos.${key}.desc`)}</p>
            </div>
            <p className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link href={demo} className="btn">{t('openDemo')}</Link>
              {publishedSlugs.includes(slug) && (
                <Link href={{ pathname: '/blog/[slug]', params: { slug } }} className="link inline-flex min-h-11 items-center">{t('readArticle')}</Link>
              )}
            </p>
          </li>
        ))}
      </ul>
      <p className="note mt-5">{t('more')}</p>
    </div>
  );
}
