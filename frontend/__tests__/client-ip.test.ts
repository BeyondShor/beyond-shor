import { describe, it, expect } from 'vitest';
import { clientIp } from '@/lib/client-ip';
import { createRateLimiter } from '@/lib/spam';

const h = (value?: string) => new Headers(value === undefined ? {} : { 'x-forwarded-for': value });

describe('clientIp', () => {
  it('uses the address appended by the reverse proxy', () => {
    expect(clientIp(h('203.0.113.7'))).toBe('203.0.113.7');
    expect(clientIp(h('1.2.3.4, 203.0.113.7'))).toBe('203.0.113.7');
    expect(clientIp(h('1.2.3.4,5.6.7.8 , 2001:db8::1 '))).toBe('2001:db8::1');
  });

  it('falls back when the header is missing or empty', () => {
    expect(clientIp(h())).toBe('unknown');
    expect(clientIp(h(''))).toBe('unknown');
    expect(clientIp(h('1.2.3.4, '))).toBe('unknown');
  });

  it('keeps the rate limit when the client forges the header', () => {
    const limit = createRateLimiter(2, 60_000);
    const attempt = (n: number) => limit(clientIp(h(`10.0.0.${n}, 203.0.113.7`)));
    expect([attempt(1), attempt(2), attempt(3)]).toEqual([true, true, false]);
  });
});
