import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { generateMathChallenge } from '@/lib/spam';
import ContactForm from './ContactForm';
import SpamInfoPanel from './SpamInfoPanel';
import PageHeader from '@/components/design/PageHeader';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'contact' });
  return {
    title: t('title'),
    description: t('intro'),
    robots: { index: false, follow: false },
  };
}

export default async function KontaktPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations('contact');
  const { question, token, issuedAt } = generateMathChallenge();

  return (
    <div className="wrap pb-20 pt-11">
      <PageHeader title={t('title')}><p>{t('intro')}</p></PageHeader>
      <div className="max-w-[720px] border-t-2 border-ink pt-9">
        <ContactForm captchaQuestion={question} captchaToken={token} loadedAt={issuedAt} locale={locale} />
        <div className="mt-6"><SpamInfoPanel /></div>
      </div>
    </div>
  );
}
