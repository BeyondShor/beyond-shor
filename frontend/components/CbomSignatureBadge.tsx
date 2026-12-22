import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

export default async function CbomSignatureBadge({ sig }: { sig: string }) {
  const t = await getTranslations('cbom');
  return (
    <div className="bg-pan p-6">
      <p>{t('sigText')}</p>
      <p className="mt-3 break-words font-mono text-base">{sig.slice(0, 64).match(/../g)?.join(' ')} …</p>
      <p className="mt-[18px] flex flex-wrap gap-3">
        <Link href={{ pathname: '/verify', query: { mode: 'cbom' } }} className="btn">{t('sigVerifyLink')}</Link>
        <a href="/cbom.json" download="cbom.json" className="btn btn-outline">{t('downloadBtn')}</a>
      </p>
    </div>
  );
}
