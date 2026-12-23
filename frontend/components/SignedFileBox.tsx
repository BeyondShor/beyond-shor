import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import SignatureSeal from '@/components/design/SignatureSeal';

interface Props {
  /** What is signed, in one sentence */
  text: string;
  /** Hex signature of the file */
  sig: string;
  /** Verifier query that preselects this file */
  verify: { mode: 'cbom' | 'lagebild'; file?: string };
  verifyLabel: string;
  download: { href: string; name: string; label: string };
  children?: ReactNode;
}

/** A signed file (CBOM, PQC-Lagebild): start of the signature, its picture, verify and download. */
export default async function SignedFileBox({ text, sig, verify, verifyLabel, download, children }: Props) {
  const t = await getTranslations('verifier');
  return (
    <div className="bg-pan p-6">
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-[minmax(0,1fr)_170px]">
        <div>
          <p>{text}</p>
          <p className="mt-3 break-words font-mono text-base">{sig.slice(0, 64).match(/../g)?.join(' ')} …</p>
          <p className="note mt-3">
            {t('filePictureNote')}{' '}
            <Link href={{ pathname: '/verify', query: { ...verify }, hash: 'bilder' }} className="link">{t('filePictureLink')}</Link>
          </p>
        </div>
        <SignatureSeal signature={sig} id={verify.mode} detail="full" label={t('filePictureLabel')} className="aspect-square w-full max-w-[170px]" />
      </div>
      <p className="mt-[18px] flex flex-wrap gap-3">
        <Link href={{ pathname: '/verify', query: { ...verify } }} className="btn">{verifyLabel}</Link>
        <a href={download.href} download={download.name} className="btn btn-outline">{download.label}</a>
      </p>
      {children}
    </div>
  );
}
