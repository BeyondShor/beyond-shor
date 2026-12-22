import { Fragment } from 'react';
import Image from 'next/image';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import type { ContentBlock, MediaBlock, QuoteBlock, SliderBlock } from '@/lib/types';
import { getStrapiUrl } from '@/lib/strapi';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { applyAutoLinksToMarkdown } from '@/lib/autolinker';
import type { AutoLink } from '@/lib/autolinker';
import { createHighlighter, type Highlighter } from 'shiki';
import { getTranslations } from 'next-intl/server';
import { slugify } from '@/lib/headings';
import { Footnotes, rehypeFootnotes, rehypeTableLabels, type NoteLabels, type Source } from '@/lib/footnotes';
import MlKemFlow from '@/components/design/MlKemFlow';
import PacketFit from '@/components/design/PacketFit';
import { splitAfterParagraph } from '@/lib/article-figures';

// ─── Shiki singleton ─────────────────────────────────────────────────────────

let _highlighterPromise: Promise<Highlighter> | null = null;

function getHighlighter(): Promise<Highlighter> {
  if (!_highlighterPromise) {
    _highlighterPromise = createHighlighter({
      themes: ['github-light', 'github-dark'],
      langs: ['typescript', 'javascript', 'python', 'bash', 'shell', 'json', 'rust', 'c', 'cpp'],
    });
  }
  return _highlighterPromise;
}

// ─── Heading text helper ─────────────────────────────────────────────────────

function nodeToText(node: React.ReactNode): string {
  if (typeof node === 'string') return node;
  if (typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(nodeToText).join('');
  if (node !== null && typeof node === 'object' && 'props' in node) {
    return nodeToText((node as { props: { children?: React.ReactNode } }).props.children);
  }
  return '';
}

// ─── Rich text ───────────────────────────────────────────────────────────────

/** Fenced code, highlighted ahead of time so the synchronous `pre` component can look it up. */
async function highlight(body: string): Promise<Map<string, string>> {
  const codeMap = new Map<string, string>();
  try {
    const highlighter = await getHighlighter();
    for (const match of body.matchAll(/^```(\w+)?[ \t]*\r?\n([\s\S]*?)^```/gm)) {
      const lang = (match[1] ?? 'text').toLowerCase();
      const code = match[2].replace(/\n$/, '');
      const key = `${lang}::${code}`;
      if (codeMap.has(key)) continue;
      try {
        codeMap.set(key, highlighter.codeToHtml(code, {
          lang: lang as never,
          themes: { light: 'github-light', dark: 'github-dark' },
          defaultColor: false,
        }));
      } catch {
        // Unknown language: plain rendering
      }
    }
  } catch {
    // Shiki unavailable: plain code blocks
  }
  return codeMap;
}

const CODE_CLASS = 'code not-prose overflow-x-auto bg-pan p-5 text-[0.9375rem] leading-relaxed';

/**
 * Called as a function, not rendered as a component: the footnotes have to be
 * numbered in reading order before the list of sources is written.
 */
function renderMarkdown(key: string, body: string, codeMap: Map<string, string>, footnotes?: { notes: Footnotes; labels: NoteLabels }) {
  return (
    <div key={key} className={`prose prose-pqc max-w-none ${footnotes ? '' : 'prose-flow'}`}>
      {ReactMarkdown({
        children: body,
        remarkPlugins: [remarkGfm, remarkMath],
        rehypePlugins: [
          [rehypeKatex, { strict: false }],
          rehypeTableLabels,
          ...(footnotes ? [[rehypeFootnotes, footnotes] as [typeof rehypeFootnotes, typeof footnotes]] : []),
        ],
        components: {
          a: ({ href, children, id, className, 'aria-label': label }) => {
            if (!href || !/^(https?:\/\/|\/|#|mailto:)/.test(href)) return <>{children}</>;
            if (href.startsWith('#')) return <a href={href} id={id} className={className} aria-label={label}>{children}</a>;
            if (href.startsWith('/blog/')) {
              const slug = href.slice('/blog/'.length).split(/[?#]/)[0];
              return <Link href={{ pathname: '/blog/[slug]', params: { slug } }}>{children}</Link>;
            }
            // other pages of this site, written locale-free in Strapi ("/cbom", "/playground#pki"):
            // same tab, current locale
            const [pathname, hash] = href.split('#');
            if (pathname in routing.pathnames && !pathname.includes('[')) {
              const internal = pathname as Exclude<keyof typeof routing.pathnames, '/blog/[slug]'>;
              return <Link href={{ pathname: internal, hash }}>{children}</Link>;
            }
            return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
          },
          table: ({ children }) => (
            <div className="table-wrap overflow-x-auto"><table className="stack-table">{children}</table></div>
          ),
          h2: ({ children }) => <h2 id={slugify(nodeToText(children))}>{children}</h2>,
          h3: ({ children }) => <h3 id={slugify(nodeToText(children))}>{children}</h3>,
          pre: ({ node, children }) => {
            const code = node?.children?.[0];
            if (code?.type === 'element' && code.tagName === 'code') {
              const classes = code.properties?.className;
              const lang = (Array.isArray(classes) ? String(classes[0] ?? '') : '').replace('language-', '') || 'text';
              const raw = code.children.map((c) => (c.type === 'text' ? c.value : '')).join('').replace(/\n$/, '');
              const html = codeMap.get(`${lang}::${raw}`);
              if (html) return <div className={CODE_CLASS} dangerouslySetInnerHTML={{ __html: html }} />;
            }
            return <pre className={CODE_CLASS}>{children}</pre>;
          },
        },
      })}
    </div>
  );
}

// ─── Other blocks ────────────────────────────────────────────────────────────

/** Pictures from Strapi that this site draws itself, by file name */
const DRAWN: Record<string, () => Promise<React.ReactNode>> = { 'MLKEM.png': MlKemFlow };

/** Figures this site adds to an article, by slug: they follow the paragraph containing `after` */
const PLACED: Record<string, { after: string; Figure: () => Promise<React.ReactNode> }> = {
  'ml-kem': { after: 'rfc-editor.org/rfc/rfc7383', Figure: PacketFit },
};

function Picture({ file, className = '' }: { file: MediaBlock['file']; className?: string }) {
  const url = getStrapiUrl(file?.url);
  if (!url) return null;
  return (
    <Image
      src={url}
      alt={file.alternativeText || ''}
      width={file.width ?? 1200}
      height={file.height ?? 675}
      className={`h-auto w-full ${className}`}
    />
  );
}

function Media({ block }: { block: MediaBlock }) {
  const Drawn = DRAWN[block.file?.name ?? ''];
  return Drawn ? <Drawn /> : <figure className="m-0"><Picture file={block.file} /></figure>;
}

function Quote({ block }: { block: QuoteBlock }) {
  return (
    <blockquote className="m-0">
      <p className="text-[1.5rem] leading-[1.3] tracking-[-0.01em]">{block.body}</p>
      {block.title && <footer className="note mt-2">{block.title}</footer>}
    </blockquote>
  );
}

function Slider({ block }: { block: SliderBlock }) {
  if (!block.files?.length) return null;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {block.files.map((file) => <figure key={file.id} className="m-0"><Picture file={file} /></figure>)}
    </div>
  );
}

async function Sources({ list }: { list: Source[] }) {
  const t = await getTranslations('article');
  return (
    <div className="art-row !mt-16">
      <section>
        <h2 id="quellen" className="scroll-mt-8 border-b-2 border-ink pb-3.5 text-[1.75rem]">{t('sources')}</h2>
        <ol className="m-0 list-none p-0">
          {list.map((s) => (
            <li key={s.n} id={`q${s.n}`} className="grid scroll-mt-8 grid-cols-[28px_minmax(0,1fr)] gap-2 border-b border-ln py-3.5">
              <strong className="font-bold">{s.n}</strong>
              <div className="min-w-0">
                <p>{s.publisher}: <a href={s.url} target="_blank" rel="noopener noreferrer" className="link">{s.title}</a></p>
                <p className="note flex flex-wrap gap-x-4">
                  {Array.from({ length: s.mentions }, (_, i) => (
                    <a key={i} href={`#r${s.n}-${i + 1}`} aria-label={t('backAria', { k: i + 1, n: s.n })} className="link inline-flex min-h-11 items-center">
                      {s.mentions > 1 ? t('backToTextN', { k: i + 1 }) : t('backToText')}
                    </a>
                  ))}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

// ─── Main renderer ───────────────────────────────────────────────────────────

interface BlockRendererProps {
  blocks: ContentBlock[];
  autoLinks?: AutoLink[];
  currentSlug?: string;
  /** Turn external links into footnotes with margin notes and a list of sources */
  footnotes?: boolean;
}

export default async function BlockRenderer({ blocks, autoLinks, currentSlug, footnotes = false }: BlockRendererProps) {
  if (!blocks?.length) return null;
  const t = await getTranslations('article');

  const linked = new Set<string>();
  const bodies = blocks.map((block) => {
    if (block.__component !== 'shared.rich-text') return '';
    return autoLinks?.length ? applyAutoLinksToMarkdown(block.body, autoLinks, currentSlug ?? '', linked) : block.body;
  });
  const codeMaps = await Promise.all(bodies.map((body) => (body ? highlight(body) : new Map<string, string>())));

  const notes = new Footnotes();
  const labels: NoteLabels = {
    footnote: (n) => t('footnote', { n }),
    show: (n) => t('footnoteShow', { n }),
    aside: t('marginNotes'),
  };

  const rendered = blocks.map((block, i) => {
    const key = `${block.__component}-${block.id}`;
    if (block.__component === 'shared.rich-text') {
      const markdown = (part: string, body: string) =>
        renderMarkdown(part, body, codeMaps[i], footnotes ? { notes, labels } : undefined);
      const placed = PLACED[currentSlug ?? ''];
      const parts = placed && splitAfterParagraph(bodies[i], placed.after);
      if (!parts) return markdown(key, bodies[i]);
      return (
        <Fragment key={key}>
          {markdown(`${key}-1`, parts[0])}
          <div className="art-row"><div className="min-w-0"><placed.Figure /></div></div>
          {parts[1] && markdown(`${key}-2`, parts[1])}
        </Fragment>
      );
    }
    const content =
      block.__component === 'shared.media' ? <Media block={block} />
      : block.__component === 'shared.quote' ? <Quote block={block} />
      : block.__component === 'shared.slider' ? <Slider block={block} />
      : null;
    return content && <div key={key} className={footnotes ? 'art-row' : 'my-8 max-w-[680px]'}><div className="min-w-0">{content}</div></div>;
  });

  return (
    <>
      {rendered}
      {notes.list.length > 0 && <Sources list={notes.list} />}
    </>
  );
}
