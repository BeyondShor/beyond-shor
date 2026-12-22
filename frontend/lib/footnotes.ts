import type { Element, ElementContent, Root, RootContent } from 'hast';
import sources from '@/data/sources.json';

/** What a source is called in the margin and in the list of sources */
export interface Source { url: string; n: number; publisher: string; title: string; mentions: number }

const KNOWN = sources as Record<string, { publisher: string; title?: string }>;

/** Collects the sources of one article across its text blocks, in reading order. */
export class Footnotes {
  private readonly byUrl = new Map<string, Source>();

  get list(): Source[] { return [...this.byUrl.values()]; }

  /** Registers one more mention of `url`; the link text names sources missing in data/sources.json. */
  cite(url: string, linkText: string): { source: Source; mention: number } {
    let source = this.byUrl.get(url);
    if (!source) {
      const known = KNOWN[url];
      source = {
        url,
        n: this.byUrl.size + 1,
        publisher: known?.publisher ?? new URL(url).hostname.replace(/^www\./, ''),
        title: known?.title ?? linkText,
        mentions: 0,
      };
      this.byUrl.set(url, source);
    }
    source.mentions += 1;
    return { source, mention: source.mentions };
  }
}

export interface NoteLabels {
  footnote: (n: number) => string;
  show: (n: number) => string;
  aside: string;
}

const el = (tagName: string, properties: Element['properties'], children: ElementContent[]): Element =>
  ({ type: 'element', tagName, properties, children });
const text = (value: string): ElementContent => ({ type: 'text', value });

function textOf(node: ElementContent | RootContent): string {
  if (node.type === 'text') return node.value;
  return 'children' in node ? node.children.map((c) => textOf(c as ElementContent)).join('') : '';
}

/** External pages are sources; links within this site stay links. */
export function isSource(href: unknown): href is string {
  return typeof href === 'string' && /^https?:\/\//.test(href) && !/^https?:\/\/([\w-]+\.)*beyond-shor\.eu([/?#]|$)/.test(href);
}

function noteBody(s: Source): ElementContent[] {
  return [
    el('strong', { className: ['text-ink'] }, [text(String(s.n))]),
    text(` ${s.publisher}: `),
    el('a', { href: s.url }, [text(s.title)]),
  ];
}

/**
 * Rehype plugin: replaces external links by numbered references and puts each
 * top-level element into a row with its notes in the margin (on a phone: a
 * fold-out below the paragraph).
 */
export function rehypeFootnotes({ notes, labels }: { notes: Footnotes; labels: NoteLabels }) {
  function replace(nodes: ElementContent[], cited: Source[]): ElementContent[] {
    return nodes.flatMap((node): ElementContent[] => {
      if (node.type !== 'element') return [node];
      if (node.tagName === 'a' && isSource(node.properties.href)) {
        const { source, mention } = notes.cite(node.properties.href, textOf(node));
        if (!cited.includes(source)) cited.push(source);
        return [
          ...node.children,
          el('a', {
            href: `#q${source.n}`,
            id: `r${source.n}-${mention}`,
            className: ['fn-ref'],
            ariaLabel: labels.footnote(source.n),
          }, [text(String(source.n))]),
        ];
      }
      return [{ ...node, children: replace(node.children, cited) }];
    });
  }

  return (tree: Root) => {
    tree.children = tree.children.flatMap((node): RootContent[] => {
      if (node.type !== 'element') return node.type === 'text' && !node.value.trim() ? [] : [node];
      const cited: Source[] = [];
      const [content] = replace([node], cited);
      const folded = cited.map((s) =>
        el('details', { className: ['art-mobile', 'note', 'mt-2', 'bg-pan', 'px-3.5'] }, [
          el('summary', { className: ['link', 'flex', 'min-h-11', 'items-center'] }, [text(labels.show(s.n))]),
          el('p', { className: ['pb-3'] }, noteBody(s)),
        ]));
      const margin = cited.map((s) => el('p', { className: ['note'] }, noteBody(s)));
      return [
        el('div', { className: ['art-row'] }, [
          el('div', { className: ['min-w-0'] }, [content, ...folded]),
          ...(margin.length ? [el('aside', { className: ['art-side'], ariaLabel: labels.aside }, margin)] : []),
        ]),
      ];
    });
  };
}

/** Column headings as data-label on every cell, so that a phone can show the table as a list. */
export function rehypeTableLabels() {
  const find = (node: Element | Root, tag: string): Element[] =>
    node.children.flatMap((c) => (c.type === 'element' ? [...(c.tagName === tag ? [c] : []), ...find(c, tag)] : []));
  return (tree: Root) => {
    for (const table of find(tree, 'table')) {
      const heads = find(table, 'th').map(textOf);
      for (const body of find(table, 'tbody')) {
        for (const row of find(body, 'tr')) {
          find(row, 'td').forEach((td, i) => { if (heads[i]) td.properties.dataLabel = heads[i]; });
        }
      }
    }
  };
}
