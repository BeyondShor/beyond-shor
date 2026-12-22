'use client';

import { useTranslations } from 'next-intl';

/**
 * Switches between light and dark. Both labels are rendered and CSS shows the
 * right one, so the server does not need to know the visitor's theme.
 */
export default function ThemeToggle() {
  const t = useTranslations('nav');

  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      // storage blocked: the choice lasts until the next page load
    }
  }

  return (
    <button type="button" onClick={toggle} className="link min-h-12 px-1">
      <span className="theme-light-only">{t('themeDark')}</span>
      <span className="theme-dark-only">{t('themeLight')}</span>
    </button>
  );
}
