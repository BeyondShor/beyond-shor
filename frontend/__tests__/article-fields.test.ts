import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/article-fields/route';

const request = () => new NextRequest('https://example.org/api/article-fields?documentId=abc123&locale=en');
const strapi = (body: string, pqcSignature: string | null) =>
  Response.json({ data: [{ title: 'T', blocks: [{ __component: 'shared.rich-text', body }], pqcSignature }] });

afterEach(() => vi.unstubAllGlobals());

describe('/api/article-fields', () => {
  it('reads text and signature uncached, so both belong to the same version', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(strapi('old', 'aa'))
      .mockResolvedValueOnce(strapi('new', 'bb'));
    vi.stubGlobal('fetch', fetchMock);

    const before = await (await GET(request())).json();
    const res = await GET(request());
    const after = await res.json();

    expect([before.blocks[0].body, before.signature]).toEqual(['old', 'aa']);
    expect([after.blocks[0].body, after.signature]).toEqual(['new', 'bb']);
    expect(res.headers.get('cache-control')).toBe('no-store');
    for (const [url, init] of fetchMock.mock.calls) {
      expect(new URL(url).searchParams.get('fields[1]')).toBe('pqcSignature');
      expect(init.cache).toBe('no-store');
      expect(init.next).toBeUndefined();
    }
  });

  it('returns an empty signature for unsigned articles', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(strapi('text', null)));
    expect((await (await GET(request())).json()).signature).toBe('');
  });
});
