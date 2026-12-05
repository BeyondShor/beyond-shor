import type { Core } from '@strapi/strapi';
import { errors } from '@strapi/utils';
import { ISSUE_UID } from './newsletter/dispatch';
import { SUBSCRIBER_UID } from './newsletter/subscribers';

/**
 * Publishing a newsletter issue is the approval to send it, so it must stay an
 * admin action. A custom API token with create/update could otherwise publish
 * through the REST API: the core REST service defaults create/update to
 * `status: 'published'`, and the document service publishes inside
 * create/update without a separate publish permission. API clients (Hermes)
 * therefore have to send `?status=draft`; anything else is refused here.
 */
function blockContentApiPublish(strapi: Core.Strapi) {
  strapi.documents.use(async (ctx: any, next: any) => {
    if (ctx.uid !== ISSUE_UID) return next();
    const publishing =
      ctx.action === 'publish' ||
      ((ctx.action === 'create' || ctx.action === 'update') && ctx.params?.status === 'published');
    if (publishing) {
      const req = strapi.requestContext.get() as any;
      if (req?.state?.route?.info?.type === 'content-api') {
        throw new errors.PolicyError(
          'Newsletter issues can only be published in the Strapi admin. Create and update drafts with ?status=draft.',
        );
      }
    }
    return next();
  });
}

/** Admin-only JSON export of all subscribers (used by the CSV button in the list view). */
function registerAdminExport(strapi: Core.Strapi) {
  strapi.server.routes({
    type: 'admin',
    prefix: '/newsletter-export',
    routes: [
      {
        method: 'GET',
        path: '/subscribers',
        handler: async (ctx: any) => {
          const ability = ctx.state?.userAbility;
          if (!ability?.can('plugin::content-manager.explorer.read', SUBSCRIBER_UID)) {
            return ctx.forbidden();
          }
          const rows = await strapi.db.query(SUBSCRIBER_UID as any).findMany({
            select: ['email', 'language', 'state', 'source', 'requestedAt', 'confirmedAt', 'unsubscribedAt', 'consentVersion'],
            orderBy: { id: 'asc' },
          });
          ctx.body = { subscribers: rows };
        },
        config: { policies: ['admin::isAuthenticatedAdmin'] },
      },
    ],
  } as any);
}

export default {
  register({ strapi }: { strapi: Core.Strapi }) {
    blockContentApiPublish(strapi);
    registerAdminExport(strapi);
  },
  bootstrap(_ctx: { strapi: Core.Strapi }) {},
};
