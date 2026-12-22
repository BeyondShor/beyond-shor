'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

const ITEM = 'link inline-flex min-h-11 items-center';

export default function ShareArticle({ title, url }: { title: string; url: string }) {
  const t = useTranslations('article');
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <p className="flex flex-wrap items-center gap-x-6">
      <span className="font-bold">{t('shareLabel')}</span>
      <button type="button" onClick={copyLink} className={ITEM}>{copied ? t('shareLinkCopied') : t('shareCopyLink')}</button>
      <a className={ITEM} target="_blank" rel="noopener noreferrer"
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}>{t('shareLinkedIn')}</a>
      <a className={ITEM} target="_blank" rel="noopener noreferrer"
        href={`https://x.com/intent/post?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`}>{t('shareX')}</a>
    </p>
  );
}
