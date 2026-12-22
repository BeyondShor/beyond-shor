'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import LanguageSwitcher from './LanguageSwitcher';
import LogoMark from './LogoMark';
import ThemeToggle from './ThemeToggle';

const NAV = [
  { href: '/blog', key: 'blog' },
  { href: '/pqc-lagebild', key: 'lagebild' },
  { href: '/playground', key: 'playground' },
  { href: '/cbom', key: 'cbom' },
  { href: '/about', key: 'about' },
] as const;

/** All five destinations fit on a phone, so there is no menu to open. */
export default function Header() {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header>
      <div className="wrap flex flex-wrap items-center justify-between gap-x-7 pb-2.5 pt-3.5">
        <Link
          href="/"
          aria-label={`Beyond Shor, ${t('home')}`}
          className="quiet inline-flex min-h-12 items-center gap-2.5 text-[1.25rem] font-bold"
        >
          <LogoMark className="h-[30px] w-[30px] shrink-0" />
          Beyond Shor
        </Link>

        <nav aria-label={t('main')} className="order-3 w-full lg:order-none lg:w-auto">
          <ul className="m-0 flex list-none flex-wrap justify-between gap-x-2 p-0 text-[0.9375rem] lg:justify-start lg:gap-x-[clamp(15px,2vw,26px)] lg:text-[1.0625rem]">
            {NAV.map(({ href, key }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={isActive(href) ? 'page' : undefined}
                  className={`quiet inline-flex min-h-12 items-center ${isActive(href) ? 'font-bold shadow-[inset_0_-4px_0_var(--ink)]' : ''}`}
                >
                  {t(key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3 sm:gap-4">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
