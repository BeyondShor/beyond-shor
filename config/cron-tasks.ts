import type { Core } from '@strapi/strapi';
import { dispatchDueIssues } from '../src/newsletter/dispatch';
import { cleanupPending } from '../src/newsletter/subscribers';

export default {
  // Send approved newsletter issues whose sendAt has passed (resumes paused runs).
  newsletterDispatch: {
    task: ({ strapi }: { strapi: Core.Strapi }) => dispatchDueIssues(strapi),
    options: { rule: '*/5 * * * *', tz: 'Europe/Berlin' },
  },
  // Delete sign-ups that were not confirmed within seven days.
  newsletterCleanup: {
    task: ({ strapi }: { strapi: Core.Strapi }) => cleanupPending(strapi),
    options: { rule: '30 3 * * *', tz: 'Europe/Berlin' },
  },
};
