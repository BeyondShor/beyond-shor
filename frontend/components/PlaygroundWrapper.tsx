'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import HybridPlayground, { type RealWorldItem } from '@/components/HybridPlayground';
import SignaturePlayground from '@/components/SignaturePlayground';
import PkiPlayground from '@/components/PkiPlayground';
import type { KemAlgorithm } from '@/lib/playground-types';
import type { DsaAlgorithm } from '@/lib/signature-types';
import { decodeShareState, type ShareState } from '@/lib/share-state';

type PlaygroundMode = 'encryption' | 'signatures';
// Two tracks: the PQC building blocks themselves, and what they mean for a PKI
type PlaygroundTrack = 'pqc' | 'pki';

interface View {
  track:  PlaygroundTrack;
  mode:   PlaygroundMode;
  shared: ShareState | null;
}

// #state=… restores a shared run, #pki / #signatures / #encryption pick the view
function viewFromHash(hash: string): View {
  if (hash.startsWith('state=')) {
    const decoded = decodeShareState(hash.slice(6));
    if (decoded) return { track: 'pqc', mode: decoded.mode, shared: decoded };
  }
  if (hash === 'pki')        return { track: 'pki', mode: 'encryption', shared: null };
  if (hash === 'signatures') return { track: 'pqc', mode: 'signatures', shared: null };
  return { track: 'pqc', mode: 'encryption', shared: null };
}

// The hash is read once per mount. Later changes come from this page itself
// (switching views, share links), which already holds that state.
let hashAtMount: string | null = null;
const readHash = () => (hashAtMount ??= window.location.hash.slice(1));
const subscribeHash = () => () => { hashAtMount = null; };

export interface PlaygroundWrapperProps {
  kemSnippetHtmls:    Record<KemAlgorithm, string>;
  dsaSnippetHtmls:    Record<DsaAlgorithm, string>;
  realWorldItems?:    RealWorldItem[];
  sigRealWorldItems?: RealWorldItem[];
  /** article slugs that are live, so demo cards only link existing articles */
  publishedSlugs?:    string[];
}

export default function PlaygroundWrapper({
  kemSnippetHtmls, dsaSnippetHtmls, realWorldItems, sigRealWorldItems, publishedSlugs = [],
}: PlaygroundWrapperProps) {
  const t = useTranslations('playground');
  // the server renders the default view; the client then applies the hash
  const hash = useSyncExternalStore(subscribeHash, readHash, () => '');
  const fromHash = useMemo(() => viewFromHash(hash), [hash]);
  const [chosen, setChosen] = useState<View | null>(null);
  const { track, mode, shared: initialState } = chosen ?? fromHash;

  function switchMode(newMode: PlaygroundMode) {
    setChosen({ track, mode: newMode, shared: null });
    history.replaceState(null, '', `#${newMode}`);
  }

  function switchTrack(newTrack: PlaygroundTrack) {
    setChosen({ track: newTrack, mode, shared: null });
    history.replaceState(null, '', `#${newTrack === 'pki' ? 'pki' : mode}`);
  }

  const tracks: { id: PlaygroundTrack; title: string; desc: string }[] = [
    { id: 'pqc', title: t('trackPqcTitle'), desc: t('trackPqcDesc') },
    { id: 'pki', title: t('trackPkiTitle'), desc: t('trackPkiDesc') },
  ];

  return (
    <div className="flex flex-col gap-10">
      {/* Track selector */}
      <div role="tablist" aria-label={t('trackLabel')} className="grid gap-3 sm:grid-cols-2">
        {tracks.map(({ id, title, desc }) => {
          const active = track === id;
          return (
            <button
              key={id}
              role="tab"
              id={`track-${id}`}
              aria-selected={active}
              aria-controls={`track-panel-${id}`}
              onClick={() => switchTrack(id)}
              className={`border-2 p-4 text-left ${active ? 'border-ink bg-pan' : 'border-ln hover:border-ink'}`}>
              <span className="block text-[1.3rem] font-medium leading-tight">{title}</span>
              <span className="note mt-1 block">{desc}</span>
            </button>
          );
        })}
      </div>

      {track === 'pki' && (
        <div role="tabpanel" id="track-panel-pki" aria-labelledby="track-pki">
          <PkiPlayground publishedSlugs={publishedSlugs} />
        </div>
      )}

      {track === 'pqc' && (
        <div role="tabpanel" id="track-panel-pqc" aria-labelledby="track-pqc" className="flex flex-col gap-10">
          {/* Mode toggle */}
          <div role="group" aria-label={t('modeLabel')} className="flex">
            {(['encryption', 'signatures'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => switchMode(m)}
                className={`min-h-12 border-2 border-ink px-5 font-medium hover:underline hover:underline-offset-4 ${m === 'signatures' ? 'border-l-0' : ''} ${mode === m ? 'bg-ink text-bg-base' : ''}`}
              >
                {t(m === 'encryption' ? 'modeToggleEncryption' : 'modeToggleSignatures')}
              </button>
            ))}
          </div>

          {/* Content */}
          {mode === 'encryption' && (
            <HybridPlayground
              key={initialState ? 'shared' : 'fresh'}
              snippetHtmls={kemSnippetHtmls}
              realWorldItems={realWorldItems}
              initialState={initialState?.mode === 'encryption' ? initialState : undefined}
            />
          )}
          {mode === 'signatures' && (
            <SignaturePlayground
              key={initialState ? 'shared' : 'fresh'}
              snippetHtmls={dsaSnippetHtmls}
              realWorldItems={sigRealWorldItems}
              initialState={initialState?.mode === 'signatures' ? initialState : undefined}
            />
          )}
        </div>
      )}
    </div>
  );
}
