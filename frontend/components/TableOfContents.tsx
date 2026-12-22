'use client';

import { useState, useEffect } from 'react';
import type { Heading } from '@/lib/headings';

interface Props {
  headings: Heading[];
  locale: string;
  variant: 'inline' | 'margin';
}

export default function TableOfContents({ headings, locale, variant }: Props) {
  const [activeId, setActiveId] = useState<string>('');

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) setActiveId(visible[0].target.id);
      },
      { rootMargin: '-80px 0% -70% 0%', threshold: 0 },
    );

    headings.forEach((h) => {
      const el = document.getElementById(h.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [headings]);

  if (headings.length < 3) return null;

  const label = locale === 'de' ? 'Inhaltsverzeichnis' : 'Table of contents';

  // Real links on purpose: the hash ends up in the URL, so sections can be shared
  // and the browser's back button works. Smooth scrolling comes from globals.css.
  const list = (linkClass: string) => (
    <ul className="space-y-1.5 border-l border-[var(--color-border)]">
      {headings.map((h) => (
        <li key={h.id}>
          <a
            href={`#${h.id}`}
            aria-current={activeId === h.id ? 'location' : undefined}
            className={`block leading-relaxed transition-colors border-l -ml-px ${linkClass} ${
              activeId === h.id
                ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-base)]'
            }`}
            style={{ paddingLeft: `${0.75 + (h.level - 2) * 0.75}rem` }}
          >
            {h.text}
          </a>
        </li>
      ))}
    </ul>
  );

  // Collapsed above the text on most screens, in the margin where there is room for it.
  if (variant === 'inline') {
    return (
      <details className="2xl:hidden mb-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-base)]/40">
        <summary className="px-4 py-3 text-sm font-semibold text-[var(--color-text-base)]">{label}</summary>
        <nav className="px-4 pb-4" aria-label={label}>
          {list('py-1 text-sm')}
        </nav>
      </details>
    );
  }

  return (
    <nav
      className="hidden 2xl:block fixed top-28 z-10 w-52 max-h-[calc(100vh-10rem)] overflow-y-auto"
      style={{ left: 'calc(50% + 26rem)' }}
      aria-label={label}
    >
      <p className="mono-label text-[var(--color-primary)] mb-4">
        {locale === 'de' ? '// inhalt' : '// contents'}
      </p>
      {list('text-xs')}
    </nav>
  );
}
