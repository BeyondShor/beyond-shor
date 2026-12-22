'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Swatch } from './charts';

interface Info { group: string | null; protocol: string | null; pq: boolean | null }

/** Shows which key-exchange group this very connection uses (as nginx saw it). Nothing is stored. */
export default function LiveConnection() {
  const t = useTranslations('pqcLagebild');
  const [info, setInfo] = useState<Info | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch('/api/tls-info', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: Info) => { if (alive) setInfo(d); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  let headline = t('live.loading');
  let body: string | null = null;
  if (failed || (info && !info.group)) {
    headline = t('live.unknown');
    body = t('live.unknownBody');
  } else if (info?.pq) {
    headline = t('live.pq');
    body = t('live.pqBody', { group: info.group ?? '', protocol: info.protocol ?? '' });
  } else if (info) {
    headline = t('live.classic');
    body = t('live.classicBody', { group: info.group ?? '', protocol: info.protocol ?? '' });
  }

  return (
    <div className="bg-pan p-6" aria-live="polite">
      <h3 className="text-[1.3rem]">{t('live.label')}</h3>
      <p className="mt-3 flex items-center gap-3 text-[1.45rem] font-medium leading-tight">
        {info?.pq != null && <Swatch fill={info.pq ? 'safe' : 'vul'} />}
        {headline}
      </p>
      {body && <p className="mt-2">{body}</p>}
    </div>
  );
}
