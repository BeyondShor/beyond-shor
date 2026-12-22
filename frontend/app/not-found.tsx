'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import PageHeader from '@/components/design/PageHeader';

// This component sits outside the [locale] layout — no NextIntlClientProvider available.
// Locale is detected from the URL path instead.

const copy = {
  de: {
    meta:  '404: Seite nicht gefunden | Beyond Shor',
    title: 'Seite nicht gefunden',
    desc:  'Die gesuchte Seite existiert nicht oder wurde verschoben.',
    back:  'Zurück zur Startseite',
    href:  '/de',
  },
  en: {
    meta:  '404: Page not found | Beyond Shor',
    title: 'Page not found',
    desc:  'The page you are looking for does not exist or has been moved.',
    back:  'Back to Home',
    href:  '/en',
  },
} as const;

export default function NotFound() {
  const pathname = usePathname() ?? '';
  const locale   = pathname.startsWith('/en') ? 'en' : 'de';
  const t        = copy[locale];

  return (
    <div className="wrap pb-20 pt-11">
      <PageHeader title={t.title}><p>{t.desc}</p></PageHeader>
      <Link href={t.href} className="btn">{t.back}</Link>
    </div>
  );
}
