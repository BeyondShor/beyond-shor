import { NextRequest, NextResponse } from 'next/server';
import { unsubscribe, getPreferences, plausibleManageLink } from '@/lib/newsletter';

/**
 * One-click unsubscribe (RFC 8058). Mail clients POST
 * `List-Unsubscribe=One-Click` to the URL in the List-Unsubscribe header.
 * A plain GET (someone opening the URL) only leads to the preference page,
 * so link scanners cannot unsubscribe anyone.
 */
export async function POST(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  const t = searchParams.get('t');
  if (!plausibleManageLink(id, t)) return new NextResponse('Invalid link', { status: 400 });
  try {
    const res = await unsubscribe(id, t as string);
    if (!res) return new NextResponse('Invalid link', { status: 404 });
    return new NextResponse('Unsubscribed', { status: 200 });
  } catch (err) {
    console.error('[newsletter] one-click unsubscribe failed:', err);
    return new NextResponse('Please try again later', { status: 503 });
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  const t = searchParams.get('t');
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  let locale: 'de' | 'en' = 'de';
  if (plausibleManageLink(id, t)) {
    try {
      locale = (await getPreferences(id, t as string))?.language ?? 'de';
    } catch {
      /* fall back to German */
    }
  }
  const path = locale === 'en' ? '/en/newsletter/preferences' : '/de/newsletter/einstellungen';
  const target = new URL(path, site);
  if (id) target.searchParams.set('id', id);
  if (t) target.searchParams.set('t', t);
  return NextResponse.redirect(target, 303);
}
