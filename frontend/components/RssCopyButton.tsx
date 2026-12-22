'use client';

import { useState } from 'react';

interface Props {
  url: string;
  copyLabel: string;
  copiedLabel: string;
}

export default function RssCopyButton({ url, copyLabel, copiedLabel }: Props) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex max-w-[720px] flex-col sm:flex-row">
      <code className="min-w-0 flex-1 select-all truncate border-2 border-ink px-4 py-3">{url}</code>
      <button type="button" onClick={handleCopy} className="btn justify-center" aria-live="polite">
        {copied ? copiedLabel : copyLabel}
      </button>
    </div>
  );
}
