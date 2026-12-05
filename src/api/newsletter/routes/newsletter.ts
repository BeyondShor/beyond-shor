/**
 * Internal newsletter routes, called server-side by the Next.js site and by
 * the cockpit. No user/API-token auth; the policy checks the shared secret.
 */
const internal = { auth: false as const, policies: ['api::newsletter.internal-secret'] };

export default {
  routes: [
    { method: 'POST', path: '/newsletter/subscribe', handler: 'newsletter.subscribe', config: internal },
    { method: 'POST', path: '/newsletter/confirm', handler: 'newsletter.confirm', config: internal },
    { method: 'POST', path: '/newsletter/preferences', handler: 'newsletter.preferences', config: internal },
    { method: 'POST', path: '/newsletter/preferences/language', handler: 'newsletter.language', config: internal },
    { method: 'POST', path: '/newsletter/unsubscribe', handler: 'newsletter.unsubscribe', config: internal },
    { method: 'GET', path: '/newsletter/stats', handler: 'newsletter.stats', config: internal },
    { method: 'GET', path: '/newsletter/subscribers', handler: 'newsletter.subscribers', config: internal },
  ],
};
