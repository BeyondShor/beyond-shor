/**
 * Client address for rate limiting, taken from X-Forwarded-For.
 *
 * The reverse proxy appends the address it actually saw to the end of the header.
 * Everything before that comes from the client and can be forged, so only the
 * last entry counts. Never expose the Next.js process without the proxy.
 */
export function clientIp(headers: Pick<Headers, 'get'>): string {
  const last = headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  return last || 'unknown';
}
