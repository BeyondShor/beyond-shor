import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { createHighlighter } from 'shiki';
import PageHeader from '@/components/design/PageHeader';
import SignedFileBox from '@/components/SignedFileBox';
import ShorSightFrame from '@/components/ShorSightFrame';
import ShorSightReport from '@/components/ShorSightReport';
import cbomData from '@/public/cbom.json';

/**
 * From lg upwards the inventory is ShorSight's own UI, built into a static page by
 * shorsight/build_inventory.py and embedded below. It does not fit a phone (its asset
 * table collapses), so smaller screens get ShorSightReport, a React rendering of the
 * same data: the signed cbom.json.
 */
const SHORSIGHT_PAGE = '/shorsight/inventory.html';

const assets = cbomData.components.filter(c => c.type === 'cryptographic-asset');
const libs   = cbomData.components.filter(c => c.type === 'library');
const tool   = cbomData.metadata.tools.components[0];
const SHORSIGHT_REPO = 'https://github.com/BeyondShor/ShorSight';
const SHORSIGHT_PYPI = 'https://pypi.org/project/shorsight/';
const LINK = 'link';
const commit = (() => {
  const prov = cbomData.metadata.properties?.find(p => p.name === 'crypto:provenance');
  try { return prov ? (JSON.parse(prov.value) as { commit?: string }).commit : undefined; }
  catch { return undefined; }
})();

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateStaticParams() {
  return [{ locale: 'de' }, { locale: 'en' }];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'cbom' });
  return {
    title:       t('pageTitle'),
    description: t('metaDescription', { count: assets.length, libs: libs.length }),
    ...pageMeta(locale, '/cbom', { title: t('pageTitle'), description: t('metaDescription', { count: assets.length, libs: libs.length }) }),
  };
}

export default async function CbomPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('cbom');

  const sigPath = join(process.cwd(), 'public/cbom.sig');
  const cbomSig = existsSync(sigPath) ? readFileSync(sigPath, 'utf8').trim() : null;

  const highlighter = await createHighlighter({ themes: ['github-light', 'github-dark'], langs: ['json'] });
  const cbomHtml = highlighter.codeToHtml(JSON.stringify(cbomData, null, 2), {
    lang: 'json',
    themes: { light: 'github-light', dark: 'github-dark' },
    defaultColor: false,
  });

  const scanned = new Date(cbomData.metadata.timestamp).toLocaleDateString(locale, { dateStyle: 'long' });

  const provenance = [
    {
      label: t('metaScanner'),
      value: (
        <a
          href={tool?.version ? `${SHORSIGHT_REPO}/releases/tag/v${tool.version}` : SHORSIGHT_REPO}
          target="_blank"
          rel="noopener noreferrer"
          className={LINK}
        >
          ShorSight {tool?.version}
        </a>
      ),
    },
    { label: t('metaScanned'), value: scanned },
    ...(commit ? [{ label: t('metaCommit'), value: <span className="font-mono">{commit.slice(0, 10)}</span> }] : []),
    {
      label: t('metaFormat'),
      value: (
        <a href="https://cyclonedx.org/guides/OWASP_CycloneDX-Authoritative-Guide-to-CBOM-en.pdf" target="_blank" rel="noopener noreferrer" className={LINK}>
          CycloneDX {cbomData.specVersion}
        </a>
      ),
    },
  ];

  return (
    <div className="wrap pb-20 pt-11">
      <PageHeader title={t('pageTitle')}><p>{t('intro', { count: assets.length, libs: libs.length })}</p></PageHeader>

      <div className="grid gap-x-16 gap-y-8 border-t-2 border-ink py-9 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <p>
            {t.rich('sourceNote', {
              github: c => <a href={SHORSIGHT_REPO} target="_blank" rel="noopener noreferrer" className={LINK}>{c}</a>,
              pypi:   c => <a href={SHORSIGHT_PYPI} target="_blank" rel="noopener noreferrer" className={LINK}>{c}</a>,
              code:   c => <code className="bg-pan px-1.5 py-0.5 text-[0.95em]">{c}</code>,
            })}
          </p>
          <p>
            <span className="hidden lg:inline">{t('embedNote')} </span>
            <span className="lg:hidden">{t('compactNote')} </span>
            {t('detailNote')}
          </p>
          <p>{t('scopeNote')}</p>
        </div>
        <div>
          {/* scan provenance: a report is only worth as much as its timestamp */}
          <dl className="m-0 mb-7">
            {provenance.map((x) => (
              <div key={x.label} className="grid grid-cols-[130px_minmax(0,1fr)] gap-x-4 border-b border-ln py-2.5">
                <dt className="font-bold">{x.label}</dt>
                <dd className="m-0">{x.value}</dd>
              </div>
            ))}
          </dl>
          {cbomSig && (
            <SignedFileBox
              text={t('sigText')}
              sig={cbomSig}
              verify={{ mode: 'cbom' }}
              verifyLabel={t('sigVerifyLink')}
              download={{ href: '/cbom.json', name: 'cbom.json', label: t('downloadBtn') }}
            />
          )}
        </div>
      </div>

      {/* ShorSight: own UI on desktop, React rendering below lg */}
      <section className="hidden lg:block" aria-label={t('embedLabel')}>
        <p className="note mb-3">{t('embedLabel')}</p>
        <ShorSightFrame src={SHORSIGHT_PAGE} title={t('embedTitle')} />
      </section>
      <section className="lg:hidden"><ShorSightReport /></section>

      <details className="mt-14 border-y border-ln">
        <summary className="link flex min-h-14 items-center font-bold">{t('rawJsonToggle')}</summary>
        <div className="mb-6 max-h-[70vh] overflow-auto bg-pan p-5 text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: cbomHtml }} />
      </details>
    </div>
  );
}
