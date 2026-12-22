import { ImageResponse } from 'next/og';
import { getArticleBySlug } from '@/lib/strapi';
import { loadOgFonts, OG_COLORS as C } from '@/lib/og-fonts';
import { sealDataUrl } from '@/lib/og-seal';

export const runtime     = 'nodejs';
export const size        = { width: 1200, height: 630 };
export const contentType = 'image/png';

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

/** Title on the left, the pattern of the article's signature on the right. */
export default async function OgImage({ params }: Props) {
  const { locale, slug } = await params;
  const article = await getArticleBySlug(slug, locale).catch(() => null);
  const title   = article?.title ?? 'Beyond Shor';
  const seal    = article?.pqcSignature ? sealDataUrl(article.pqcSignature) : null;

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: C.bg, color: C.ink, fontFamily: 'Schibsted Grotesk', fontWeight: 500 }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: seal ? 570 : 1200, padding: '56px 40px 52px 64px' }}>
          <div style={{ display: 'flex', fontSize: 30 }}>Beyond Shor</div>
          <div style={{ display: 'flex', fontSize: title.length > 60 ? 46 : 54, lineHeight: 1.08, letterSpacing: '-0.03em' }}>{title}</div>
          <div style={{ display: 'flex', fontSize: 26, color: C.mut }}>{article?.category?.name ?? 'beyond-shor.eu'}</div>
        </div>
        {/* eslint-disable-next-line jsx-a11y/alt-text -- rendered to a PNG */}
        {seal && <img src={seal} width={630} height={630} style={{ width: 630, height: 630, flexShrink: 0 }} />}
      </div>
    ),
    { ...size, fonts: loadOgFonts() },
  );
}
