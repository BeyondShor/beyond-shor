import { describe, expect, it } from 'vitest';
import type { Element, Root } from 'hast';
import { Footnotes, isSource, rehypeFootnotes, rehypeTableLabels } from '@/lib/footnotes';
import { deadlineStatus } from '@/lib/deadlines';
import { splitAfterParagraph } from '@/lib/article-figures';
import { signaturePattern } from '@/lib/signature-pattern';

const el = (tagName: string, properties: Element['properties'], children: Element['children']): Element =>
  ({ type: 'element', tagName, properties, children });
const text = (value: string) => ({ type: 'text' as const, value });
const labels = { footnote: (n: number) => `Fußnote ${n}`, show: (n: number) => `Quelle ${n}`, aside: 'Quellen' };

describe('footnotes', () => {
  it('treats external pages as sources, own pages as links', () => {
    expect(isSource('https://csrc.nist.gov/pubs/fips/203/final')).toBe(true);
    expect(isSource('https://beyond-shor.eu/de/blog/ml-kem')).toBe(false);
    expect(isSource('/de/blog/ml-kem')).toBe(false);
    expect(isSource('https://notbeyond-shor.eu/')).toBe(true);
  });

  it('numbers by first mention and reuses the number across blocks', () => {
    const notes = new Footnotes();
    const link = (href: string, t: string) => el('a', { href }, [text(t)]);
    const run = (children: Element[]) => {
      const tree: Root = { type: 'root', children };
      rehypeFootnotes({ notes, labels })(tree);
      return JSON.stringify(tree);
    };
    const first = run([el('p', {}, [link('https://a.example/x', 'A'), text(' und '), link('https://b.example/y', 'B')])]);
    const second = run([el('p', {}, [link('https://a.example/x', 'wieder A'), link('/de/blog/ml-kem', 'intern')])]);
    expect(notes.list.map((s) => [s.n, s.publisher, s.title, s.mentions])).toEqual([[1, 'a.example', 'A', 2], [2, 'b.example', 'B', 1]]);
    expect(first).toContain('"id":"r1-1"');
    expect(second).toContain('"id":"r1-2"');
    expect(second).toContain('"href":"/de/blog/ml-kem"');
  });

  it('labels table cells with their column heading', () => {
    const td = el('td', {}, [text('1.088')]);
    const tree: Root = { type: 'root', children: [el('table', {}, [
      el('thead', {}, [el('tr', {}, [el('th', {}, [text('Chiffrat')])])]), el('tbody', {}, [el('tr', {}, [td])]),
    ])] };
    rehypeTableLabels()(tree);
    expect(td.properties.dataLabel).toBe('Chiffrat');
  });
});

describe('Q-Day deadlines', () => {
  it('compares the end of a year with the assumed Q-Day', () => {
    expect(deadlineStatus(2029, 2030)).toBe('inTime');
    expect(deadlineStatus(2030, 2030)).toBe('close');
    expect(deadlineStatus(2031, 2030)).toBe('late');
  });
});

describe('signature pattern', () => {
  const sig = Array.from({ length: 3309 }, (_, i) => ((i * 73 + 41) & 0xff).toString(16).padStart(2, '0')).join('');

  it('is deterministic', () => {
    expect(signaturePattern(sig, 'small')).toEqual(signaturePattern(sig, 'small'));
  });

  it('never contains a contour without a segment', () => {
    for (let i = 0; i < 40; i++) {
      const hex = i.toString(16).padStart(2, '0').repeat(3309);
      for (const detail of ['full', 'small'] as const) {
        expect(JSON.stringify(signaturePattern(hex, detail))).not.toMatch(/lz/);
      }
    }
  });

  it('changes when a single byte anywhere in the signature changes', () => {
    const base = signaturePattern(sig, 'small').solid;
    for (const at of [0, 1700, 3308]) {
      const changed = sig.slice(0, at * 2) + (parseInt(sig.slice(at * 2, at * 2 + 2), 16) ^ 1).toString(16).padStart(2, '0') + sig.slice(at * 2 + 2);
      expect(signaturePattern(changed, 'small').solid).not.toBe(base);
    }
  });

  it('has 6 to 17 dimensions, as the texts say', () => {
    const seen = new Set(Array.from({ length: 400 }, (_, i) => signaturePattern(i.toString(16).padStart(64, '0'), 'small').dimensions));
    expect([Math.min(...seen), Math.max(...seen)]).toEqual([6, 17]);
  });
});

describe('figures inside an article', () => {
  it('splits after the paragraph with the marker', () => {
    expect(splitAfterParagraph('eins\n\nzwei [RFC](x) Ende.\n\n## drei', '(x)')).toEqual(['eins\n\nzwei [RFC](x) Ende.', '## drei']);
    expect(splitAfterParagraph('eins\r\n\r\nzwei x', 'x')).toEqual(['eins\r\n\r\nzwei x', '']);
    expect(splitAfterParagraph('eins', 'x')).toBeNull();
  });
});
