import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@/lib/spam';

const STRAPI_URL = process.env.STRAPI_URL ?? 'http://localhost:1337';
const STRAPI_API_TOKEN = process.env.STRAPI_API_TOKEN ?? '';

// 20 requests per IP per minute, like /api/article-fields.
const limit = createRateLimiter(20, 60_000);

/**
 * Signed fields and stored signature of a sent newsletter issue, for the verifier
 * (mode "newsletter"). Mails link to /verify?mode=newsletter&docId=… without the
 * 6.6 kB signature; it is loaded here, just like cbom.sig for the CBOM.
 */
export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
  if (!limit(ip)) return NextResponse.json({ error: 'Too many requests' }, { status: 429 });

  const { searchParams } = new URL(req.url);
  const documentId = searchParams.get('documentId')?.trim() ?? '';
  const locale = searchParams.get('locale') === 'en' ? 'en' : 'de';
  if (!/^[a-z0-9]{10,40}$/i.test(documentId)) {
    return NextResponse.json({ error: 'Missing or invalid documentId' }, { status: 400 });
  }

  const url = new URL(`${STRAPI_URL}/api/newsletter-issues`);
  url.searchParams.set('filters[documentId][$eq]', documentId);
  url.searchParams.set('locale', locale);
  url.searchParams.set('fields[0]', 'edition');
  url.searchParams.set('fields[1]', 'subject');
  url.searchParams.set('fields[2]', 'body');
  url.searchParams.set('fields[3]', 'sendAt');
  url.searchParams.set('fields[4]', 'pqcSignature');

  const headers: HeadersInit = { 'Content-Type': 'application/json' };
  if (STRAPI_API_TOKEN) headers.Authorization = `Bearer ${STRAPI_API_TOKEN}`;

  let res: Response;
  try {
    res = await fetch(url.toString(), { headers, next: { revalidate: 60 } });
  } catch {
    return NextResponse.json({ error: 'Strapi unreachable' }, { status: 502 });
  }
  if (!res.ok) return NextResponse.json({ error: 'Strapi error' }, { status: 502 });

  const issue = (await res.json()).data?.[0];
  // Not yet sent issues stay invisible here as well.
  if (!issue || !issue.sendAt || new Date(issue.sendAt).getTime() > Date.now()) {
    return NextResponse.json({ error: 'Issue not found' }, { status: 404 });
  }
  return NextResponse.json({
    edition: issue.edition ?? '',
    subject: issue.subject ?? '',
    body: issue.body ?? '',
    signature: issue.pqcSignature ?? '',
  });
}
