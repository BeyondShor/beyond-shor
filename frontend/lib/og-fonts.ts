import { readFileSync } from 'fs';
import { join } from 'path';

/** Schibsted Grotesk Medium (SIL OFL 1.1) as TTF, the image renderer reads no WOFF2. */
export function loadOgFonts() {
  return [
    {
      name: 'Schibsted Grotesk',
      data: readFileSync(join(process.cwd(), 'public/fonts/schibsted-grotesk-medium.ttf')),
      weight: 500 as const,
      style: 'normal' as const,
    },
  ];
}

export const OG_COLORS = { bg: '#fbfbfd', pan: '#eef0f7', ink: '#13162e', mut: '#50556f', safe: '#1f36d6', vul: '#e65300' };
