/**
 * Core REST routes for newsletter issues. Hermes drafts issues through them
 * (custom API token: find, findOne, create, update). Publishing through the
 * content API is blocked in src/index.ts, so publishing stays an admin action.
 * There is deliberately no `delete` permission for Hermes' token.
 */
import { factories } from '@strapi/strapi';

export default factories.createCoreRouter('api::newsletter-issue.newsletter-issue');
