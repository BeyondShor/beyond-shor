// Key derivation of the hybrid playground, shared by the worker and its tests.
//
// Both secrets go into HKDF as key material, everything both sides exchanged goes into `info`:
// the X25519 public keys, the KEM public key and the KEM ciphertext. Without the ciphertext the
// combiner would not be IND-CCA secure in general (NIST SP 800-227, section 4.6.3); X-Wing may
// only leave it out because of the way ML-KEM is built, and the playground also runs FrodoKEM
// and Classic McEliece.

import type { KemAlgorithm } from './playground-types';

export interface Exchanged {
  clientX25519Pub: Uint8Array;
  serverX25519Pub: Uint8Array;
  kemServerPub:    Uint8Array;
  kemCiphertext:   Uint8Array;
}

function concat(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** SHA-256 over all exchanged values. Hashed because a McEliece key alone is over 1 MB and
 *  implementations limit the length of `info`. The lengths are fixed per KEM, so plain
 *  concatenation is unambiguous. */
export async function kdfContext(x: Exchanged): Promise<Uint8Array<ArrayBuffer>> {
  const all = concat(x.clientX25519Pub, x.serverX25519Pub, x.kemServerPub, x.kemCiphertext);
  return new Uint8Array(await crypto.subtle.digest('SHA-256', all));
}

/** HKDF-SHA256(salt, x25519Secret ‖ kemSecret, info = label ‖ context) → AES-256-GCM key */
export async function deriveHybridKey(
  kem: KemAlgorithm,
  x25519Secret: Uint8Array,
  kemSecret: Uint8Array,
  salt: Uint8Array,
  context: Uint8Array,
): Promise<CryptoKey> {
  const label = new TextEncoder().encode(`hybrid-pqc-playground-v2/x25519+${kem}/`);
  const ikm = await crypto.subtle.importKey('raw', concat(x25519Secret, kemSecret), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: concat(salt), info: concat(label, context) },
    ikm,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  );
}
