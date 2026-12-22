import { ImageResponse } from 'next/og';
import { loadOgFonts, OG_COLORS as C } from '@/lib/og-fonts';

export const runtime     = 'nodejs';
export const alt         = 'Beyond Shor Playground';
export const size        = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Public key sizes, drawn to scale up to FrodoKEM; McEliece runs off the edge
const KEYS = [
  { name: 'X25519',            bytes: 32,      color: C.vul },
  { name: 'ML-KEM-1024',       bytes: 1568,    color: C.safe },
  { name: 'FrodoKEM-1344',     bytes: 21520,   color: C.safe },
  { name: 'McEliece 8192128',  bytes: 1357824, color: C.safe },
];

export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const en = (await params).locale === 'en';
  const n = new Intl.NumberFormat(en ? 'en-US' : 'de-DE');
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '56px 64px 52px', background: C.bg, color: C.ink, fontFamily: 'Schibsted Grotesk', fontWeight: 500 }}>
        <div style={{ display: 'flex', fontSize: 30 }}>Beyond Shor</div>
        <div style={{ display: 'flex', fontSize: 76, lineHeight: 1.02, letterSpacing: '-0.035em', maxWidth: 1000 }}>
          {en ? 'Try post-quantum cryptography in your browser' : 'Post-Quanten-Kryptografie im Browser ausprobieren'}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', fontSize: 24, color: C.mut }}>{en ? 'Public key sizes in bytes' : 'Größe des öffentlichen Schlüssels in Byte'}</div>
          {KEYS.map((k) => (
            <div key={k.name} style={{ display: 'flex', alignItems: 'center', fontSize: 24, overflow: 'hidden' }}>
              <div style={{ display: 'flex', flexShrink: 0, width: 230 }}>{k.name}</div>
              <div style={{ display: 'flex', flexShrink: 0, width: 130 }}>{n.format(k.bytes)}</div>
              <div style={{ display: 'flex', height: 22, flexShrink: 0, width: k.bytes > 21520 ? 900 : Math.max(2, (k.bytes / 21520) * 560), background: k.color }} />
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size, fonts: loadOgFonts() },
  );
}
