import type { Core } from '@strapi/strapi';
import { isLang, LANGS } from '../../../newsletter/config';
import {
  requestSubscription, confirmSubscription, getPreferences, updateLanguage, unsubscribe, SUBSCRIBER_UID,
} from '../../../newsletter/subscribers';
import { DELIVERY_UID, ISSUE_UID } from '../../../newsletter/dispatch';

const body = (ctx: any) => (ctx.request.body ?? {}) as Record<string, unknown>;

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async subscribe(ctx: any) {
    const b = body(ctx);
    if (!isLang(b.language) || typeof b.consentText !== 'string' || typeof b.consentVersion !== 'string') {
      return ctx.badRequest('language, consentText and consentVersion are required');
    }
    try {
      const outcome = await requestSubscription(strapi, {
        email: String(b.email ?? ''),
        language: b.language,
        source: typeof b.source === 'string' ? b.source : undefined,
        consentText: b.consentText,
        consentVersion: b.consentVersion,
      });
      // The site shows the same message for every outcome except "invalid".
      ctx.body = { ok: outcome !== 'invalid', outcome };
    } catch (err) {
      strapi.log.error('[newsletter] subscribe failed:', err);
      ctx.status = 500;
      ctx.body = { ok: false, outcome: 'error' };
    }
  },

  async confirm(ctx: any) {
    ctx.body = await confirmSubscription(strapi, body(ctx).token);
  },

  async preferences(ctx: any) {
    const b = body(ctx);
    const prefs = await getPreferences(strapi, b.id, b.t);
    if (!prefs) return ctx.notFound();
    ctx.body = prefs;
  },

  async language(ctx: any) {
    const b = body(ctx);
    if (!isLang(b.language)) return ctx.badRequest('language');
    const prefs = await updateLanguage(strapi, b.id, b.t, b.language);
    if (!prefs) return ctx.notFound();
    ctx.body = prefs;
  },

  async unsubscribe(ctx: any) {
    const b = body(ctx);
    const prefs = await unsubscribe(strapi, b.id, b.t);
    if (!prefs) return ctx.notFound();
    ctx.body = prefs;
  },

  /** Aggregates for the cockpit (no addresses). */
  async stats(ctx: any) {
    const subs = strapi.db.query(SUBSCRIBER_UID as any);
    const counts: Record<string, Record<string, number>> = {};
    for (const status of ['pending', 'confirmed', 'unsubscribed', 'bounced']) {
      counts[status] = {};
      for (const language of LANGS) {
        counts[status][language] = await subs.count({ where: { state: status, language } });
      }
    }
    const since = (days: number) => new Date(Date.now() - days * 86_400_000);
    const confirmed30d = await subs.count({ where: { state: 'confirmed', confirmedAt: { $gte: since(30) } } });
    const unsubscribed30d = await subs.count({ where: { unsubscribedAt: { $gte: since(30) } } });
    const confirmedRows = await subs.findMany({ where: { state: 'confirmed' }, select: ['source'] });
    const bySource: Record<string, number> = {};
    for (const r of confirmedRows) bySource[r.source ?? 'unknown'] = (bySource[r.source ?? 'unknown'] ?? 0) + 1;

    const issues = await strapi.db.query(ISSUE_UID as any).findMany({
      select: ['documentId', 'locale', 'edition', 'subject', 'sendAt', 'publishedAt', 'updatedAt', 'pqcSignature'],
      orderBy: { edition: 'desc' },
      limit: 24,
    });
    const deliveries = await strapi.db.query(DELIVERY_UID as any).findMany({ orderBy: { id: 'desc' }, limit: 24 });

    const byDoc = new Map<string, any>();
    for (const r of issues) {
      const d = byDoc.get(r.documentId) ?? { documentId: r.documentId, edition: r.edition, sendAt: r.sendAt, locales: {} };
      const l = d.locales[r.locale] ?? {};
      l[r.publishedAt ? 'published' : 'draft'] = {
        subject: r.subject, updatedAt: r.updatedAt, publishedAt: r.publishedAt, signed: Boolean(r.pqcSignature),
      };
      d.locales[r.locale] = l;
      byDoc.set(r.documentId, d);
    }
    ctx.body = {
      subscribers: { counts, confirmed30d, unsubscribed30d, bySource },
      issues: [...byDoc.values()].map((d) => ({
        ...d,
        deliveries: deliveries
          .filter((x: any) => x.issueDocumentId === d.documentId)
          .map((x: any) => ({
            language: x.language, status: x.state, recipients: x.recipients, sent: x.sent, failed: x.failed,
            startedAt: x.startedAt, finishedAt: x.finishedAt, lastError: x.lastError,
          })),
      })),
    };
  },

  /** Full list for the cockpit's CSV export. */
  async subscribers(ctx: any) {
    const rows = await strapi.db.query(SUBSCRIBER_UID as any).findMany({
      select: ['email', 'language', 'state', 'source', 'requestedAt', 'confirmedAt', 'unsubscribedAt', 'consentVersion'],
      orderBy: { id: 'asc' },
    });
    ctx.body = { subscribers: rows };
  },
});
