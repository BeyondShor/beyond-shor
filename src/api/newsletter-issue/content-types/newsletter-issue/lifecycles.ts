/**
 * Newsletter issue lifecycle: on publish, sign the language version with
 * ML-DSA-65 and send a test copy to NEWSLETTER_TEST_TO.
 *
 * Both run on the next tick, after the publish transaction has committed
 * (SQLite would otherwise deadlock on the write lock), and read/write the
 * table directly, outside the document service (see article lifecycles).
 */
import { signIssue } from '../../../../newsletter/signing';
import { sendTestCopy } from '../../../../newsletter/dispatch';

function signAndTest(documentId: string, locale: string) {
  setImmediate(async () => {
    try {
      const table = () => (strapi.db as any).getConnection('newsletter_issues');
      const row = await table()
        .where({ document_id: documentId, locale })
        .whereNotNull('published_at')
        .first('edition', 'subject', 'body');
      if (!row) return;
      const sig = signIssue(documentId, locale, row.edition ?? '', row.subject ?? '', row.body ?? '');
      await table()
        .where({ document_id: documentId, locale })
        .whereNotNull('published_at')
        .update({ pqc_signature: sig });
      strapi.log.info(`[pqc] Signed newsletter issue ${documentId} (${locale})`);
    } catch (err) {
      strapi.log.error('[pqc] Signing newsletter issue failed:', err);
      return;
    }
    try {
      await sendTestCopy(strapi, documentId, locale);
    } catch (err) {
      strapi.log.error('[newsletter] test copy failed:', err);
    }
  });
}

export default {
  // The signature is written by this lifecycle only; never accept it from the
  // admin form or the API (Hermes), and never let a save wipe it.
  async beforeCreate(event: any) {
    const data = event.params?.data;
    if (data && !data.publishedAt) delete data.pqcSignature;
  },

  async beforeUpdate(event: any) {
    const data = event.params?.data;
    if (data) delete data.pqcSignature;
  },

  // Strapi 5 publishes by inserting a new row with publishedAt set.
  async afterCreate(event: any) {
    const { documentId, locale, publishedAt } = event.result ?? {};
    if (publishedAt && documentId) signAndTest(documentId, locale ?? 'de');
  },
};
