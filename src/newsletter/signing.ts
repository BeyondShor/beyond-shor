/**
 * ML-DSA-65 signature for newsletter issues, same key as the articles.
 *
 * Signed message (UTF-8, no pre-hashing; ML-DSA hashes internally with SHAKE-256):
 *   documentId | locale | edition | subject | body
 *
 * The verifier on /verify (mode "newsletter") rebuilds exactly this string.
 */
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';

export function buildIssueMessage(documentId: string, locale: string, edition: string, subject: string, body: string): Uint8Array {
  return Buffer.from([documentId, locale, edition, subject, body].join('|'), 'utf8');
}

export function signIssue(documentId: string, locale: string, edition: string, subject: string, body: string): string {
  const hex = process.env.ML_DSA_PRIVATE_KEY;
  if (!hex) throw new Error('ML_DSA_PRIVATE_KEY not set');
  // cbom: ml-dsa-65:newsletter-signing
  const sig = ml_dsa65.sign(buildIssueMessage(documentId, locale, edition, subject, body), Uint8Array.from(Buffer.from(hex, 'hex')));
  return Buffer.from(sig).toString('hex');
}
