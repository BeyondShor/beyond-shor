'use client';

import { useEffect, useState } from 'react';
import type { Heading } from '@/lib/headings';

interface Props {
  headings: Heading[];
  label: string;
  showLabel: string;
}

/** Contents beside the text; on narrower screens a fold-out above it. */
export default function TableOfContents({ headings, label, showLabel }: Props) {
  const [activeId, setActiveId] = useState('');
  const chapters = headings.filter((h) => h.level === 2);
  const shown = chapters.length >= 3 ? chapters : headings;

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) setActiveId(visible[0].target.id);
      },
      { rootMargin: '0px 0% -70% 0%', threshold: 0 },
    );
    for (const h of headings) {
      const el = document.getElementById(h.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [headings]);

  // Keeps the grid's first column even without contents
  if (shown.length < 3) return <div className="hidden min-[1080px]:block" />;

  // Real links on purpose: the hash ends up in the URL, so sections can be shared
  // and the browser's back button works. Smooth scrolling comes from globals.css.
  const list = (
    <ul className="m-0 list-none p-0">
      {shown.map((h) => (
        <li key={h.id}>
          <a
            href={`#${h.id}`}
            aria-current={activeId === h.id ? 'location' : undefined}
            className={`quiet block hyphens-auto py-2.5 leading-[1.3] ${activeId === h.id ? 'font-bold' : ''}`}
          >
            {h.text}
          </a>
        </li>
      ))}
    </ul>
  );

  return (
    <div>
      <details className="border-b border-ln min-[1080px]:hidden">
        <summary className="link flex min-h-12 items-center font-bold">{showLabel}</summary>
        <nav className="pb-3" aria-label={label}>{list}</nav>
      </details>
      <nav className="sticky top-0 hidden max-h-screen overflow-y-auto pb-8 pt-16 text-sm min-[1080px]:block" aria-label={label}>
        <p className="pb-1 font-bold">{label}</p>
        {list}
      </nav>
    </div>
  );
}
