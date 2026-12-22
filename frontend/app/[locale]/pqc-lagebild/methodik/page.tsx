import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { pageMeta } from '@/lib/seo';
import { PQC_LAGEBILD_PUBLIC, loadLagebild, formatMonth, formatNumber } from '@/lib/pqc-lagebild';
import PageHeader from '@/components/design/PageHeader';

export const revalidate = 3600;

interface PageProps { params: Promise<{ locale: string }> }

export async function generateStaticParams() {
  return [{ locale: 'de' }, { locale: 'en' }];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pqcLagebild.method' });
  return {
    title: t('pageTitle'),
    description: t('metaDescription'),
    ...pageMeta(locale, '/pqc-lagebild/methodik', { title: t('pageTitle'), description: t('metaDescription') }),
    ...(PQC_LAGEBILD_PUBLIC ? {} : { robots: { index: false, follow: false } }),
  };
}

const SECTIONS = ['what', 'who', 'categories', 'how', 'hosting', 'mail', 'privacy', 'views', 'software', 'limits', 'automation'] as const;

export default async function MethodPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('pqcLagebild.method');
  const { latest } = loadLagebild();
  const ds = latest?.data ?? null;
  const contactLink = (chunks: ReactNode) => (
    <Link href="/kontakt" className="text-[var(--color-primary)] underline underline-offset-4 hover:opacity-80">{chunks}</Link>
  );

  return (
    <div className="wrap pb-20 pt-11">
      <PageHeader title={t('pageTitle')}>
        <p>{t('intro')}</p>
        <p><Link href="/pqc-lagebild" className="link inline-flex min-h-11 items-center">{t('back')}</Link></p>
      </PageHeader>

      <aside id="messserver" aria-labelledby="messserver-title" className="bg-pan p-6 sm:p-7">
        <h2 id="messserver-title" className="text-[1.5rem]">{t('operators.title')}</h2>
        <p className="mt-3 max-w-[78ch]">{t('operators.body')}</p>
        <p className="mt-3 max-w-[78ch]">{t.rich('operators.contact', { link: contactLink })}</p>
      </aside>

      <div className="mt-12">
        {SECTIONS.map((s) => (
          <section key={s} id={s} className="grid gap-x-14 gap-y-3 border-t border-ln py-8 md:grid-cols-[280px_minmax(0,1fr)]">
            <h2 className="hyphens-auto text-[1.5rem]">{t(`${s}.title`)}</h2>
            <div className="min-w-0">
              <div className="max-w-[72ch] space-y-4">
                {t(`${s}.body`).split('\n\n').map((x, i) => <p key={i}>{x}</p>)}
              </div>
              {s === 'who' && ds && (
                <table className="tbl tbl-tight mt-7">
                  <caption className="note pb-3 text-left">{t('sourcesCaption', { month: formatMonth(ds.month, locale) })}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('sourcesSource')}</th>
                      <th scope="col">{t('sourcesLicense')}</th>
                      <th scope="col" className="text-right">{t('sourcesCount')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ds.sources.map((src) => (
                      <tr key={src.id}>
                        <td>
                          {src.url ? <a href={src.url} target="_blank" rel="noopener noreferrer" className="link">{src.label}</a> : src.label}
                          {src.listId && <span className="note ml-2">ID {src.listId}</span>}
                        </td>
                        <td>{src.license ?? '–'}</td>
                        <td className="text-right tabular-nums">{formatNumber(src.count, locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {s === 'privacy' && ds && (
                <p className="note mt-4">{t('minCellNow', { min: String(ds.minCell), suppressed: formatNumber(ds.suppressedCells, locale) })}</p>
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
