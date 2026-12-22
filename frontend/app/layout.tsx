import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { getLocale } from 'next-intl/server';
import 'katex/dist/katex.min.css';
import './globals.css';

const fontSans = localFont({
  src: [
    { path: '../node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2', style: 'normal' },
    { path: '../node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-italic.woff2', style: 'italic' },
  ],
  weight: '400 900',
  variable: '--font-schibsted',
  display: 'swap',
  preload: true,
});

const fontMono = localFont({
  src: '../node_modules/@fontsource-variable/atkinson-hyperlegible-mono/files/atkinson-hyperlegible-mono-latin-wght-normal.woff2',
  weight: '200 800',
  variable: '--font-atkinson-mono',
  display: 'swap',
  preload: false,
});

// Runs before the first paint, so a stored choice does not flash in the other theme
const THEME_SCRIPT = `try{var t=localStorage.getItem('theme')}catch(e){}document.documentElement.dataset.theme=t==='dark'||t==='light'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'`;

const SITE = {
  de: {
    title: 'Beyond Shor: Post-Quanten-Kryptografie',
    description:
      'Fundierte Artikel zu Post-Quanten-Kryptografie: wie die Verfahren funktionieren, was die Standards verlangen und wie man eine Migration plant.',
  },
  en: {
    title: 'Beyond Shor: Post-Quantum Cryptography',
    description:
      'In-depth articles on post-quantum cryptography: how the algorithms work, what the standards say, and how to plan a migration.',
  },
} as const;

// Defaults for every page; pages without their own title (e.g. 404) fall back to these,
// so they follow the locale instead of always being English.
export async function generateMetadata(): Promise<Metadata> {
  const site = SITE[(await getLocale()) === 'en' ? 'en' : 'de'];
  return {
    metadataBase: new URL(
      process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
    ),
    alternates: {
      types: {
        'application/rss+xml': [
          { url: '/de/feed.xml', title: 'Beyond Shor RSS (Deutsch)' },
          { url: '/en/feed.xml', title: 'Beyond Shor RSS (English)' },
        ],
      },
    },
    title: {
      default: site.title,
      template: '%s | Beyond Shor',
    },
    description: site.description,
    keywords: [
      'post-quantum cryptography',
      'PQC',
      'NIST',
      'lattice cryptography',
      'cybersecurity',
      'quantum-safe',
    ],
    authors: [{ name: 'Beyond Shor' }],
    robots: { index: true, follow: true },
    manifest: '/site.webmanifest',
    icons: {
      icon: [
        { url: '/favicon.svg',       type: 'image/svg+xml' },
        { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
        { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
        { url: '/favicon.ico',       sizes: '32x32', type: 'image/x-icon' },
      ],
      shortcut: '/favicon.ico',
      apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    },
    openGraph: {
      type: 'website',
      siteName: 'Beyond Shor',
      images: [{ url: '/og-default.png', width: 1200, height: 630, alt: site.title }],
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={`${fontSans.variable} ${fontMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col">
        {children}
        <script defer src="https://analytics.beyond-shor.eu/script.js" data-website-id="1cfde2d7-291d-4c33-b7a4-e182a6c12d53"></script>
      </body>
    </html>
  );
}
