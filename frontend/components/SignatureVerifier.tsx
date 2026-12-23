'use client';

import { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import SignatureSeal from '@/components/design/SignatureSeal';
import type { ContentBlock, MediaBlock, SliderBlock } from '@/lib/types';

type StepStatus = 'done' | 'error';
type VerifyStatus = 'idle' | 'verifying' | 'valid' | 'invalid' | 'error';
type Mode = 'article' | 'newsletter' | 'cbom' | 'lagebild';

interface Step {
  label: string;
  value: string;
  status: StepStatus;
}

const PUBLIC_KEY_HEX = process.env.NEXT_PUBLIC_ML_DSA_PUBLIC_KEY ?? '';

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, '');
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// ML-DSA-65 signatures are always 3309 bytes long (FIPS 204, table 2)
const SIGNATURE_HEX = /^[0-9a-f]{6618}$/i;

function truncateHex(hex: string, start = 20, end = 12): string {
  if (hex.length <= start + end + 3) return hex;
  return `${hex.slice(0, start)}…${hex.slice(-end)}`;
}

// ─── Canonical block serialization (article mode) ─────────────────────────────
// Must be identical to the logic in lifecycles.ts and sign-articles.mjs.

async function hashFileWeb(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  const buffer = await res.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  return bytesToHex(new Uint8Array(hashBuffer));
}

type SerializedBlock = Record<string, unknown>;

async function processBlock(block: ContentBlock): Promise<SerializedBlock> {
  switch (block.__component) {
    case 'shared.rich-text':
      return { __component: 'shared.rich-text', body: block.body ?? '' };

    case 'shared.quote':
      return { __component: 'shared.quote', body: block.body ?? '', title: block.title ?? '' };

    case 'shared.media': {
      const sha256 = (block as MediaBlock).file?.url ? await hashFileWeb((block as MediaBlock).file.url) : null;
      return { __component: 'shared.media', file: sha256 ? { sha256 } : null };
    }

    case 'shared.slider': {
      const files = (block as SliderBlock).files ?? [];
      const hashes = await Promise.all(
        files.map((f) => (f.url ? hashFileWeb(f.url) : Promise.resolve(null))),
      );
      return { __component: 'shared.slider', files: hashes.map((sha256) => (sha256 ? { sha256 } : null)) };
    }
  }
}

async function serializeBlocks(blocks: ContentBlock[]): Promise<string> {
  if (!Array.isArray(blocks) || blocks.length === 0) return '';
  const processed = await Promise.all(blocks.map(processBlock));
  return JSON.stringify(processed);
}

// ─────────────────────────────────────────────────────────────────────────────

const inputCls =
  'min-h-12 w-full border-2 border-ink bg-bg-base px-3.5 py-2.5 font-mono text-ink placeholder:text-mut';

interface Props {
  defaultSig?: string;
  defaultDocId?: string;
  defaultMode?: Mode;
  /** PQC-Lagebild: signed files on offer (newest first), the preselected one, and the dataset key. */
  lagebildFiles?: string[];
  defaultLagebildFile?: string;
  lagebildPublicKey?: string;
}

export default function SignatureVerifier({
  defaultSig   = '',
  defaultDocId = '',
  defaultMode  = 'article',
  lagebildFiles = [],
  defaultLagebildFile = '',
  lagebildPublicKey = '',
}: Props) {
  const t      = useTranslations('verifier');
  const locale = useLocale();

  const [mode, setMode]     = useState<Mode>(defaultMode);
  const [copied, setCopied] = useState(false);
  const [sig, setSig]       = useState(defaultSig);
  const [docId, setDocId]   = useState(defaultDocId);
  const [status, setStatus] = useState<VerifyStatus>('idle');
  const [steps, setSteps]   = useState<Step[]>([]);
  // The signature a check has loaded itself (CBOM, PQC-Lagebild, stored newsletter signature)
  const [loadedSig, setLoadedSig] = useState('');
  const [lbFile, setLbFile] = useState(defaultLagebildFile || lagebildFiles[0] || '');

  // The PQC-Lagebild has its own signing key (it is signed on the measurement server).
  const shownKey = mode === 'lagebild' ? lagebildPublicKey : PUBLIC_KEY_HEX;

  function switchMode(m: Mode) {
    if (m === mode) return;
    setMode(m);
    setLoadedSig('');
    setStatus('idle');
    setSteps([]);
  }

  async function copyKey() {
    await navigator.clipboard.writeText(shownKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2_000);
  }

  // ── Article verification ──────────────────────────────────────────────────

  async function verifyArticle(sigValue: string, docIdValue: string) {
    if (status === 'verifying') return;
    setStatus('verifying');
    setSteps([]);
    setLoadedSig('');

    try {
      // Step 1 — fetch article fields from Strapi via Next.js API route
      const res = await fetch(
        `/api/article-fields?documentId=${encodeURIComponent(docIdValue.trim())}&locale=${locale}`,
      );
      if (!res.ok) {
        const { error } = await res.json().catch(() => ({ error: 'Unknown error' }));
        setSteps([{ label: t('stepFetch'), value: error ?? t('fetchError'), status: 'error' }]);
        setStatus('error');
        return;
      }
      const { title, blocks, signature }: { title: string; blocks: ContentBlock[]; signature?: string } = await res.json();
      setSteps([{ label: t('stepFetch'), value: title, status: 'done' }]);

      // Step 2 — hash any media files in blocks
      const isMedia = (b: ContentBlock) =>
        b.__component === 'shared.media' || b.__component === 'shared.slider';
      const mediaCount = blocks.filter(isMedia).length;
      if (mediaCount > 0) {
        setSteps((s) => [
          ...s,
          { label: t('stepMedia'), value: `${mediaCount} file(s)…`, status: 'done' },
        ]);
      }

      const { ml_dsa65 } = await import('@noble/post-quantum/ml-dsa.js');

      // Step 3 — construct canonical message
      const blocksJson = await serializeBlocks(blocks);
      const message    = [docIdValue.trim(), locale, title, blocksJson].join('|');

      // Raw UTF-8 bytes — passed directly to ML-DSA-65 without pre-hashing.
      // ML-DSA processes them internally with SHAKE-256 per FIPS 204 §5.2.
      const rawBytes = new TextEncoder().encode(message);
      const nBlocks  = blocks.length;
      const nMedia   = blocks.filter(isMedia).length;
      const msgInfo  = `${rawBytes.length.toLocaleString()} B · ${nBlocks} Block(s)${nMedia > 0 ? ` · ${nMedia}× media SHA-256` : ''}`;
      setSteps((s) => [...s, { label: t('stepMessage'), value: msgInfo, status: 'done' }]);

      // Step 4 — show the signature that was provided
      const sigClean = sigValue.replace(/\s+/g, '');
      setSteps((s) => [
        ...s,
        {
          label:  t('stepSig'),
          value:  `${truncateHex(sigClean, 16, 16)} (${(sigClean.length / 2).toLocaleString()} B)`,
          status: 'done',
        },
      ]);

      // Step 5 — ML-DSA-65.verify
      const publicKey = hexToBytes(PUBLIC_KEY_HEX);
      const sigBytes  = hexToBytes(sigValue);
      const valid     = ml_dsa65.verify(sigBytes, rawBytes, publicKey);

      setSteps((s) => [
        ...s,
        {
          label:  t('stepVerify'),
          value:  valid ? t('resultValid') : t(signature && signature.toLowerCase() !== sigClean.toLowerCase() ? 'resultNotCurrent' : 'resultInvalid'),
          status: valid ? 'done' : 'error',
        },
      ]);
      setStatus(valid ? 'valid' : 'invalid');
    } catch (err) {
      console.error('[pqc-verifier]', err);
      setSteps((s) => [
        ...s,
        { label: t('stepVerify'), value: t('resultError'), status: 'error' },
      ]);
      setStatus('error');
    }
  }

  // ── Newsletter verification ───────────────────────────────────────────────
  // Message: documentId | locale | edition | subject | body (Markdown), as in
  // src/newsletter/signing.ts on the Strapi side.

  async function verifyNewsletter(sigValue: string, docIdValue: string) {
    if (status === 'verifying') return;
    setStatus('verifying');
    setSteps([]);
    setLoadedSig('');

    try {
      const res = await fetch(
        `/api/newsletter-fields?documentId=${encodeURIComponent(docIdValue.trim())}&locale=${locale}`,
      );
      if (!res.ok) {
        const { error } = await res.json().catch(() => ({ error: 'Unknown error' }));
        setSteps([{ label: t('newsletterStepFetch'), value: error ?? t('fetchError'), status: 'error' }]);
        setStatus('error');
        return;
      }
      const { edition, subject, body, signature }: { edition: string; subject: string; body: string; signature: string } = await res.json();
      setSteps([{ label: t('newsletterStepFetch'), value: `${edition} · ${subject}`, status: 'done' }]);
      // From a newsletter mail only the documentId is known; the signature is the one
      // stored at approval. A signature pasted into the form takes precedence.
      const sigToCheck = sigValue.trim() || signature;
      if (!sigToCheck) {
        setSteps((s) => [...s, { label: t('newsletterStepSigStored'), value: t('resultError'), status: 'error' }]);
        setStatus('error');
        return;
      }

      const { ml_dsa65 } = await import('@noble/post-quantum/ml-dsa.js');
      const rawBytes = new TextEncoder().encode([docIdValue.trim(), locale, edition, subject, body].join('|'));
      setSteps((s) => [...s, { label: t('stepMessage'), value: `${rawBytes.length.toLocaleString()} B`, status: 'done' }]);

      const sigClean = sigToCheck.replace(/\s+/g, '');
      setLoadedSig(sigClean);
      setSteps((s) => [...s, {
        label: sigValue.trim() ? t('stepSig') : t('newsletterStepSigStored'),
        value: `${truncateHex(sigClean, 16, 16)} (${(sigClean.length / 2).toLocaleString()} B)`,
        status: 'done',
      }]);

      const valid = ml_dsa65.verify(hexToBytes(sigClean), rawBytes, hexToBytes(PUBLIC_KEY_HEX));
      setSteps((s) => [...s, {
        label: t('stepVerify'),
        value: valid ? t('newsletterResultValid') : t('newsletterResultInvalid'),
        status: valid ? 'done' : 'error',
      }]);
      setStatus(valid ? 'valid' : 'invalid');
    } catch (err) {
      console.error('[pqc-newsletter-verifier]', err);
      setSteps((s) => [...s, { label: t('stepVerify'), value: t('resultError'), status: 'error' }]);
      setStatus('error');
    }
  }

  // ── CBOM verification ─────────────────────────────────────────────────────

  async function verifyCbom() {
    if (status === 'verifying') return;
    setStatus('verifying');
    setSteps([]);
    setLoadedSig('');

    try {
      // Step 1 — fetch cbom.json as text (exact content that was signed)
      const cbomRes = await fetch('/cbom.json');
      if (!cbomRes.ok) throw new Error(`cbom.json: ${cbomRes.status}`);
      const cbomText = await cbomRes.text();
      const cbomData = JSON.parse(cbomText) as { components: unknown[]; metadata?: { timestamp?: string } };
      const cbomBytes = new TextEncoder().encode(cbomText).length;
      const timestamp = cbomData.metadata?.timestamp
        ? ` · ${new Date(cbomData.metadata.timestamp).toLocaleDateString(locale, { dateStyle: 'medium' })}`
        : '';
      setSteps([{
        label:  t('cbomStepFetchData'),
        value:  `${cbomData.components.length} ${t('cbomComponents')}${timestamp}, ${cbomBytes.toLocaleString()} B`,
        status: 'done',
      }]);

      // Step 2 — fetch cbom.sig
      const sigRes = await fetch('/cbom.sig');
      if (!sigRes.ok) throw new Error(`cbom.sig: ${sigRes.status}`);
      const sigHex = (await sigRes.text()).trim();
      setLoadedSig(sigHex);
      setSteps((s) => [
        ...s,
        {
          label:  t('cbomStepFetchSig'),
          value:  `${truncateHex(sigHex, 16, 16)} (${(sigHex.length / 2).toLocaleString()} B)`,
          status: 'done',
        },
      ]);

      const { ml_dsa65 } = await import('@noble/post-quantum/ml-dsa.js');

      // Step 3 — message = exact UTF-8 bytes of cbom.json as written by the scanner
      const msgBytes = new TextEncoder().encode(cbomText);
      setSteps((s) => [
        ...s,
        {
          label:  t('cbomStepMessage'),
          value:  `${msgBytes.length.toLocaleString()} B (UTF-8 of cbom.json)`,
          status: 'done',
        },
      ]);

      // Step 4 — ML-DSA-65.verify
      const publicKey = hexToBytes(PUBLIC_KEY_HEX);
      const sigBytes  = hexToBytes(sigHex);
      const valid     = ml_dsa65.verify(sigBytes, msgBytes, publicKey);

      setSteps((s) => [
        ...s,
        {
          label:  t('stepVerify'),
          value:  valid ? t('cbomResultValid') : t('cbomResultInvalid'),
          status: valid ? 'done' : 'error',
        },
      ]);
      setStatus(valid ? 'valid' : 'invalid');
    } catch (err) {
      console.error('[pqc-cbom-verifier]', err);
      setSteps((s) => [
        ...s,
        { label: t('stepVerify'), value: t('resultError'), status: 'error' },
      ]);
      setStatus('error');
    }
  }

  // ── PQC-Lagebild verification ─────────────────────────────────────────────

  async function verifyLagebild() {
    if (status === 'verifying' || !lbFile) return;
    setStatus('verifying');
    setSteps([]);
    setLoadedSig('');

    try {
      // Step 1 — the published file, as exact bytes
      const dataRes = await fetch(`/api/pqc-lagebild/${encodeURIComponent(lbFile)}`, { cache: 'no-store' });
      if (!dataRes.ok) throw new Error(`${lbFile}: ${dataRes.status}`);
      const dataBuf = new Uint8Array(await dataRes.arrayBuffer());
      setSteps([{ label: t('lagebildStepFetchData'), value: `${lbFile}, ${dataBuf.length.toLocaleString()} B`, status: 'done' }]);

      // Step 2 — its signature
      const sigRes = await fetch(`/api/pqc-lagebild/${encodeURIComponent(lbFile)}.sig`, { cache: 'no-store' });
      if (!sigRes.ok) throw new Error(`${lbFile}.sig: ${sigRes.status}`);
      const sigHex = (await sigRes.text()).trim();
      setLoadedSig(sigHex);
      setSteps((s) => [...s, {
        label: t('lagebildStepFetchSig'),
        value: `${truncateHex(sigHex, 16, 16)} (${(sigHex.length / 2).toLocaleString()} B)`,
        status: 'done',
      }]);

      const { ml_dsa65 } = await import('@noble/post-quantum/ml-dsa.js');
      setSteps((s) => [...s, { label: t('cbomStepMessage'), value: `${dataBuf.length.toLocaleString()} B (UTF-8 of ${lbFile})`, status: 'done' }]);

      // Step 3 — ML-DSA-65.verify against the dataset key
      const valid = ml_dsa65.verify(hexToBytes(sigHex), dataBuf, hexToBytes(lagebildPublicKey));
      setSteps((s) => [...s, {
        label: t('stepVerify'),
        value: valid ? t('lagebildResultValid') : t('lagebildResultInvalid'),
        status: valid ? 'done' : 'error',
      }]);
      setStatus(valid ? 'valid' : 'invalid');
    } catch (err) {
      console.error('[pqc-lagebild-verifier]', err);
      setSteps((s) => [...s, { label: t('stepVerify'), value: t('resultError'), status: 'error' }]);
      setStatus('error');
    }
  }

  // ── Event handlers ────────────────────────────────────────────────────────

  async function handleArticleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (mode === 'newsletter') await verifyNewsletter(sig, docId);
    else await verifyArticle(sig, docId);
  }

  // ── Render ────────────────────────────────────────────────────────────────

  // The picture belongs to the signature in the form, otherwise to the one the check has loaded.
  const typedSig   = mode === 'article' || mode === 'newsletter' ? sig.replace(/\s+/g, '') : '';
  const pictureSig = typedSig || loadedSig;
  const pictureCaption = typedSig ? t('picturesCaption') : t('picturesCaptionLoaded');

  return (
    <section aria-labelledby="verifier-heading">

      {/* ── Page header ──────────────────────────────────────────────── */}
      <header className="mb-10">
        <h1
          id="verifier-heading"
          className="text-[clamp(2.4rem,5vw,3.75rem)] leading-[1.02] tracking-[-0.03em] text-[var(--color-text-base)]"
        >
          {t('pageTitle')}
        </h1>
      </header>

      {/* ── Mode toggle ──────────────────────────────────────────────── */}
      <div
        role="tablist"
        aria-label={t('modeToggleLabel')}
        className="mb-10 grid grid-cols-2 border-2 border-ink sm:flex sm:w-fit"
      >
        {(['article', 'newsletter', 'cbom', 'lagebild'] as const).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => switchMode(m)}
            className={`min-h-12 px-4 font-medium hover:underline hover:underline-offset-4 sm:px-5 ${
              mode === m
                ? 'bg-ink text-bg-base'
                : ''
            }`}
          >
            {m === 'article' ? t('modeArticle') : m === 'newsletter' ? t('modeNewsletter') : m === 'cbom' ? t('modeCbom') : t('modeLagebild')}
          </button>
        ))}
      </div>

      {/* ── Description ──────────────────────────────────────────────── */}
      <div className="mb-8 space-y-3 max-w-3xl">
        <p className="leading-relaxed">
          {mode === 'article' ? t('description') : mode === 'newsletter' ? t('descriptionNewsletter') : mode === 'cbom' ? t('descriptionCbom') : t('descriptionLagebild')}
        </p>
        <p className="leading-relaxed">
          {mode === 'article' ? t('intro') : mode === 'newsletter' ? t('introNewsletter') : mode === 'cbom' ? t('introCbom') : t('introLagebild')}
        </p>
      </div>

      {/* ── Public key (articles and CBOM share one key; the PQC-Lagebild has its own) ── */}
      <div className="mb-8">
        <p className="mono-label text-[var(--color-text-muted)] mb-2">{mode === 'lagebild' ? t('pubKeyLabelLagebild') : t('pubKeyLabel')}</p>
        <div className="flex items-center gap-3 border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-4 py-3">
          <code className="min-w-0 flex-1 break-all text-xs font-mono leading-relaxed text-[var(--color-primary)]">
            {shownKey
              ? truncateHex(shownKey, 40, 16)
              : t('pubKeyNotConfigured')}
          </code>
          {shownKey && (
            <button
              type="button"
              onClick={copyKey}
              className="shrink-0 border border-[var(--color-border)] px-3 py-1 text-sm text-[var(--color-text-muted)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
            >
              {copied ? t('pubKeyCopied') : t('pubKeyCopy')}
            </button>
          )}
        </div>
      </div>

      {/* ── Message format ───────────────────────────────────────────── */}
      <div className="mb-10">
        <p className="mono-label text-[var(--color-text-muted)] mb-2">
          {mode === 'article' || mode === 'newsletter' ? t('messageFormatLabel') : t('messageFormatLabelCbom')}
        </p>
        <div className="border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-4 py-3">
          {mode === 'article' ? (
            <>
              <code className="text-xs font-mono text-[var(--color-text-muted)]">
                documentId{' '}
                <span className="text-[var(--color-primary)]">|</span>{' '}
                locale{' '}
                <span className="text-[var(--color-primary)]">|</span>{' '}
                title{' '}
                <span className="text-[var(--color-primary)]">|</span>{' '}
                blocks (JSON, media = SHA-256 hashes)
              </code>
              <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                {t('messageFormatDesc')}
              </p>
            </>
          ) : mode === 'newsletter' ? (
            <>
              <code className="text-xs text-[var(--color-text-muted)]">
                documentId <span className="text-[var(--color-primary)]">|</span> locale{' '}
                <span className="text-[var(--color-primary)]">|</span> edition{' '}
                <span className="text-[var(--color-primary)]">|</span> subject{' '}
                <span className="text-[var(--color-primary)]">|</span> body (Markdown)
              </code>
              <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                {t('messageFormatDescNewsletter')}
              </p>
            </>
          ) : mode === 'cbom' ? (
            <>
              <code className="text-xs font-mono text-[var(--color-text-muted)]">
                <span className="text-[var(--color-primary)]">UTF-8</span>
                {' ('}cbom.json{')'}
              </code>
              <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                {t('messageFormatDescCbom')}
              </p>
            </>
          ) : (
            <>
              <code className="text-xs font-mono text-[var(--color-text-muted)]">
                <span className="text-[var(--color-primary)]">UTF-8</span>
                {' ('}{lbFile || 'lagebild-YYYY-MM.json'}{')'}
              </code>
              <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                {t('messageFormatDescLagebild')}
              </p>
            </>
          )}
        </div>
      </div>

      {/* ── Article form ─────────────────────────────────────────────── */}
      {(mode === 'article' || mode === 'newsletter') && (
        <form onSubmit={handleArticleVerify} className="space-y-4">
          <p className="mono-label text-[var(--color-text-muted)] mb-1">{t('formLabel')}</p>

          {/* Signature (newsletter: optional, otherwise loaded from the server) */}
          <div>
            <label className="mb-1 block text-xs text-[var(--color-text-muted)]">
              {mode === 'newsletter' ? t('fieldSignatureOptional') : t('fieldSignature')}
            </label>
            <textarea
              value={sig}
              onChange={(e) => setSig(e.target.value)}
              rows={3}
              required={mode !== 'newsletter'}
              spellCheck={false}
              placeholder={mode === 'newsletter' ? t('newsletterSigPlaceholder') : '3f8b2a04e1…'}
              className={`${inputCls} resize-y`}
            />
          </div>

          {/* Document ID */}
          <div>
            <label className="mb-1 block text-xs text-[var(--color-text-muted)]">
              {t('fieldDocumentId')}
            </label>
            <input
              value={docId}
              onChange={(e) => setDocId(e.target.value)}
              required
              spellCheck={false}
              placeholder="abc123xyz"
              className={inputCls}
            />
          </div>

          <button
            type="submit"
            disabled={status === 'verifying'}
            className="btn"
          >
            {status === 'verifying' ? t('verifying') : t('submitButton')}
          </button>
        </form>
      )}

      {/* ── CBOM verify ──────────────────────────────────────────────── */}
      {mode === 'cbom' && (
        <div>
          <p className="mono-label text-[var(--color-text-muted)] mb-4">{t('cbomFormLabel')}</p>
          <button
            onClick={verifyCbom}
            disabled={status === 'verifying'}
            className="btn"
          >
            {status === 'verifying' ? t('verifying') : t('submitButtonCbom')}
          </button>
        </div>
      )}

      {/* ── PQC-Lagebild verify ──────────────────────────────────────── */}
      {mode === 'lagebild' && (
        <div className="space-y-4">
          <p className="mono-label text-[var(--color-text-muted)] mb-1">{t('lagebildFormLabel')}</p>
          {lagebildFiles.length ? (
            <>
              <div>
                <label htmlFor="lb-file" className="mb-1 block text-xs text-[var(--color-text-muted)]">{t('lagebildFileLabel')}</label>
                <select
                  id="lb-file"
                  value={lbFile}
                  onChange={(e) => { setLbFile(e.target.value); setStatus('idle'); setSteps([]); setLoadedSig(''); }}
                  className={inputCls}
                >
                  {lagebildFiles.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <button
                onClick={verifyLagebild}
                disabled={status === 'verifying'}
                className="btn"
              >
                {status === 'verifying' ? t('verifying') : t('submitButtonLagebild')}
              </button>
            </>
          ) : (
            <p className="text-sm">{t('lagebildNoFiles')}</p>
          )}
        </div>
      )}

      {/* ── Verification steps (shared for all modes) ────────────────── */}
      {steps.length > 0 && (
        <div className="mt-8 border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-5 space-y-3">
          <p className="mono-label text-[var(--color-text-muted)] mb-4">{t('stepsLabel')}</p>

          {steps.map((step, i) => (
            <div key={i} className="flex gap-3 text-xs">
              <span
                className={`mt-0.5 shrink-0 ${
                  step.status === 'done' ? 'text-safe' : 'text-vult'
                }`}
                aria-hidden="true"
              >
                {step.status === 'done' ? '✓' : '✗'}
              </span>
              <div className="min-w-0">
                <span className="text-[var(--color-text-muted)]">{step.label}&nbsp;&nbsp;</span>
                <span
                  className={`break-all ${
                    i === steps.length - 1
                      ? step.status === 'done'
                        ? 'text-safe font-semibold'
                        : 'text-vult font-semibold'
                      : 'text-[var(--color-text-base)]'
                  }`}
                >
                  {step.value}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Every signature has a picture, computed from it ──────────────── */}
      <section id="bilder" aria-labelledby="pictures-heading" className="mt-16 border-t-2 border-ink pt-6">
        <h2 id="pictures-heading" className="mb-5 text-[1.75rem] leading-tight tracking-[-0.02em]">{t('picturesTitle')}</h2>
        <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_260px] md:gap-12">
          <div className="max-w-3xl space-y-3 leading-relaxed">
            <p>{t('picturesWhat')}</p>
            <p>{t('picturesHow')}</p>
            <p>{t('picturesWhy')}</p>
          </div>
          {SIGNATURE_HEX.test(pictureSig) && (
            <figure className="order-first max-w-[260px] md:order-none">
              <SignatureSeal signature={pictureSig} id="verifier" detail="full" label={pictureCaption} className="aspect-square w-full" />
              <figcaption className="note mt-2.5">{pictureCaption}</figcaption>
            </figure>
          )}
        </div>
      </section>

    </section>
  );
}
