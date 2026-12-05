/**
 * Sending of newsletter issues (run by the cron task every five minutes).
 *
 * An issue goes out when
 *   - both language versions (de, en) are published (= approved in the admin),
 *   - sendAt is set and has passed, but not by more than STALE_SEND_MS,
 *   - each version carries its ML-DSA signature.
 * Each language is sent to the confirmed subscribers of that language, one
 * mail at a time, throttled to NEWSLETTER_RATE_PER_MINUTE. Progress lives in
 * "Newsletter-Versand" (newsletter-delivery): after a crash or an SMTP error
 * the next run continues after the last subscriber that was sent to.
 */
import type { Core } from '@strapi/strapi';
import { LANGS, STALE_SEND_MS, ratePerMinute, isLang, type Lang } from './config';
import { createTransport, sendMail, isPermanentRecipientError, smtpConfigured } from './mailer';
import { issueMail, markdownToMailHtml, markdownToText, type IssueContent } from './templates';
import { preferencesUrl, oneClickUnsubscribeUrl, maskEmail } from './tokens';
import { SUBSCRIBER_UID } from './subscribers';

export const ISSUE_UID = 'api::newsletter-issue.newsletter-issue';
export const DELIVERY_UID = 'api::newsletter-delivery.newsletter-delivery';

const BATCH = 25;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let running = false;
const warned = new Set<string>();

function warnOnce(strapi: Core.Strapi, key: string, msg: string) {
  if (warned.has(key)) return;
  warned.add(key);
  strapi.log.warn(`[newsletter] ${msg}`);
}

function contentOf(row: any): IssueContent {
  return {
    lang: row.locale,
    documentId: row.documentId,
    edition: row.edition,
    subject: row.subject,
    preheader: row.preheader,
    bodyHtml: markdownToMailHtml(row.body ?? ''),
    bodyText: markdownToText(row.body ?? ''),
    signed: Boolean(row.pqcSignature),
  };
}

function headersFor(documentId: string, edition: string): Record<string, string> {
  return {
    'List-Unsubscribe': `<${oneClickUnsubscribeUrl(documentId)}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    'List-Id': 'Beyond Shor Newsletter <newsletter.beyond-shor.eu>',
    'X-Newsletter-Edition': edition,
  };
}

export async function dispatchDueIssues(strapi: Core.Strapi): Promise<void> {
  if (running) return;
  running = true;
  try {
    const now = Date.now();
    const rows = await strapi.db.query(ISSUE_UID as any).findMany({
      where: { publishedAt: { $notNull: true }, sendAt: { $notNull: true, $lte: new Date(now) } },
    });
    const byDoc = new Map<string, any[]>();
    for (const r of rows) {
      if (!isLang(r.locale)) continue;
      byDoc.set(r.documentId, [...(byDoc.get(r.documentId) ?? []), r]);
    }

    for (const [documentId, versions] of byDoc) {
      const deliveries = await strapi.db.query(DELIVERY_UID as any).findMany({ where: { issueDocumentId: documentId } });
      const open = LANGS.filter((l) => deliveries.find((d: any) => d.language === l)?.state !== 'done');
      if (open.length === 0) continue;

      const edition = versions[0].edition;
      const started = deliveries.length > 0;
      const missing = LANGS.filter((l) => !versions.some((v) => v.locale === l));
      if (missing.length && !started) {
        warnOnce(strapi, `missing:${documentId}`, `issue ${edition}: waiting for published version(s) ${missing.join(', ')}`);
        continue;
      }
      const sendAt = new Date(versions[0].sendAt).getTime();
      if (!started && now - sendAt > STALE_SEND_MS) {
        warnOnce(strapi, `stale:${documentId}`, `issue ${edition}: sendAt ${versions[0].sendAt} is more than 3 days ago, not sending automatically (set a new sendAt)`);
        continue;
      }
      if (versions.some((v) => !v.pqcSignature)) {
        warnOnce(strapi, `unsigned:${documentId}`, `issue ${edition}: waiting for the ML-DSA signature`);
        continue;
      }
      if (!smtpConfigured()) {
        warnOnce(strapi, 'smtp', 'NEWSLETTER_SMTP_HOST is not set, nothing is sent');
        return;
      }

      for (const lang of open) {
        const row = versions.find((v) => v.locale === lang);
        if (!row) continue;
        const ok = await sendLanguage(strapi, row, lang, deliveries.find((d: any) => d.language === lang));
        if (!ok) return; // SMTP trouble: stop this run, retry in five minutes
      }
    }
  } catch (err) {
    strapi.log.error('[newsletter] dispatch failed:', err);
  } finally {
    running = false;
  }
}

/** Sends one language version. Returns false if the run had to pause. */
async function sendLanguage(strapi: Core.Strapi, row: any, lang: Lang, delivery: any | undefined): Promise<boolean> {
  const subs = strapi.db.query(SUBSCRIBER_UID as any);
  const log = strapi.db.query(DELIVERY_UID as any);

  if (!delivery) {
    const recipients = await subs.count({ where: { state: 'confirmed', language: lang } });
    delivery = await log.create({
      data: {
        issueDocumentId: row.documentId, edition: row.edition, language: lang,
        state: 'sending', recipients, sent: 0, failed: 0, cursor: 0, startedAt: new Date(),
      },
    });
    strapi.log.info(`[newsletter] sending ${row.edition} (${lang}) to ${recipients} subscriber(s)`);
  } else {
    await log.update({ where: { id: delivery.id }, data: { state: 'sending', lastError: null } });
    strapi.log.info(`[newsletter] resuming ${row.edition} (${lang}) after subscriber #${delivery.cursor}`);
  }

  const content = contentOf(row);
  const delay = Math.ceil(60_000 / ratePerMinute());
  const transport = createTransport(true);
  let { cursor = 0, sent = 0, failed = 0 } = delivery;

  try {
    for (;;) {
      const batch = await subs.findMany({
        where: { state: 'confirmed', language: lang, id: { $gt: cursor } },
        orderBy: { id: 'asc' },
        limit: BATCH,
        select: ['id', 'documentId', 'email'],
      });
      if (batch.length === 0) break;

      for (const sub of batch) {
        const mail = issueMail(content, { preferences: preferencesUrl(lang, sub.documentId) });
        try {
          await sendMail(transport, sub.email, mail, headersFor(sub.documentId, row.edition));
          sent += 1;
        } catch (err: any) {
          if (!isPermanentRecipientError(err)) {
            await log.update({
              where: { id: delivery.id },
              data: { state: 'paused', cursor, sent, failed, lastError: String(err?.message ?? err).slice(0, 1000) },
            });
            strapi.log.error(`[newsletter] ${row.edition} (${lang}) paused at #${cursor}: ${err?.message ?? err}`);
            return false;
          }
          failed += 1;
          await subs.update({
            where: { id: sub.id },
            data: { state: 'bounced', lastError: String(err?.response ?? err?.message ?? err).slice(0, 250) },
          });
          strapi.log.warn(`[newsletter] ${maskEmail(sub.email)} rejected, marked as bounced`);
        }
        cursor = sub.id;
        await log.update({ where: { id: delivery.id }, data: { cursor, sent, failed } });
        await sleep(delay);
      }
    }
    await log.update({ where: { id: delivery.id }, data: { state: 'done', finishedAt: new Date(), cursor, sent, failed } });
    strapi.log.info(`[newsletter] ${row.edition} (${lang}) done: ${sent} sent, ${failed} rejected`);
    return true;
  } finally {
    transport.close();
  }
}

/** Test copy of one published language version to NEWSLETTER_TEST_TO. */
export async function sendTestCopy(strapi: Core.Strapi, documentId: string, locale: string): Promise<void> {
  const to = process.env.NEWSLETTER_TEST_TO;
  if (!to || !smtpConfigured() || !isLang(locale)) return;
  const row = await strapi.db.query(ISSUE_UID as any).findOne({
    where: { documentId, locale, publishedAt: { $notNull: true } },
  });
  if (!row) return;
  const done = await strapi.db.query(DELIVERY_UID as any).findOne({ where: { issueDocumentId: documentId, language: locale } });
  if (done) return; // already (being) sent: a correction afterwards needs no test mail

  const mail = issueMail(contentOf(row), { preferences: `${preferencesUrl(locale, 'test0000000000')}` }, { test: true });
  const transport = createTransport();
  try {
    await sendMail(transport, to, mail, { 'X-Newsletter-Edition': row.edition });
    strapi.log.info(`[newsletter] test copy of ${row.edition} (${locale}) sent`);
  } finally {
    transport.close();
  }
}
