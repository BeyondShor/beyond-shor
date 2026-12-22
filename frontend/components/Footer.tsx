import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

const COLUMNS = [
  [
    { href: '/verify', key: 'verify' },
    { href: '/timeline', key: 'timeline' },
    { href: '/anderswo', key: 'elsewhere' },
    { href: '/kontakt', key: 'contact' },
  ],
  [
    { href: '/newsletter', key: 'newsletter' },
    { href: '/rss', key: 'rss' },
    { href: '/impressum', key: 'impressum' },
    { href: '/datenschutz', key: 'datenschutz' },
  ],
] as const;

export default function Footer() {
  const t = useTranslations('footer');
  return (
    <footer className="mt-auto bg-pan">
      <div className="wrap grid gap-x-12 gap-y-6 pb-11 pt-9 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="max-w-[36ch] space-y-3">
          <p>{t('about')}</p>
          <p>
            <a href="https://github.com/BeyondShor/beyond-shor" target="_blank" rel="noopener noreferrer" className="link inline-flex min-h-11 items-center">
              {t('source')}
            </a>
          </p>
        </div>
        {COLUMNS.map((links, i) => (
          <ul key={i} className="m-0 list-none p-0">
            {links.map(({ href, key }) => (
              <li key={href}>
                <Link href={href} className="quiet inline-flex min-h-11 items-center">{t(key)}</Link>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </footer>
  );
}
