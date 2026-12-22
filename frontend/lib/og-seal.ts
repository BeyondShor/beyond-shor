import { signaturePattern } from './signature-pattern';
import { OG_COLORS as C } from './og-fonts';

/** The pattern of a signature as a data URL for the image renderer. */
export function sealDataUrl(signature: string): string {
  const p = signaturePattern(signature, 'full');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="630" height="630">
<rect width="1000" height="1000" fill="${C.pan}"/>
<pattern id="h" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(${p.angle})"><rect width="16" height="7.7" fill="${C.safe}"/></pattern>
<path d="${p.hatched}" fill="url(#h)" fill-rule="evenodd"/><path d="${p.solid}" fill="${C.safe}" fill-rule="evenodd"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}
