'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

/** The first bytes of an article's signature, with the way to verify or copy it. */
export default function SignatureBox({ signature, documentId }: { signature: string; documentId: string }) {
  const t = useTranslations('article');
  const [copied, setCopied] = useState(false);
  const start = signature.slice(0, 64).match(/../g)?.join(' ') ?? '';

  async function copy() {
    await navigator.clipboard.writeText(signature);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section id="signatur" aria-labelledby="signature-title" className="scroll-mt-8 bg-pan p-6">
      <h2 id="signature-title" className="text-[1.5rem]">{t('signatureTitle')}</h2>
      <p className="mt-2.5">{t('signatureText', { n: signature.length / 2 })}</p>
      <p className="mt-3 break-words font-mono text-base">{start} …</p>
      <p className="note mt-3 break-words">{t('documentId')} <span className="font-mono">{documentId}</span></p>
      <p className="mt-[18px] flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link href={{ pathname: '/verify', query: { sig: signature, docId: documentId } }} className="btn">{t('signatureVerify')}</Link>
        <button type="button" onClick={copy} className="link min-h-11">{copied ? t('signatureCopied') : t('signatureCopy')}</button>
      </p>
    </section>
  );
}
