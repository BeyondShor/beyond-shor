import * as React from 'react';
import { Button } from '@strapi/design-system';
import { useFetchClient } from '@strapi/strapi/admin';

const UID = 'api::newsletter-subscriber.newsletter-subscriber';
const COLUMNS = ['email', 'language', 'state', 'source', 'requestedAt', 'confirmedAt', 'unsubscribedAt', 'consentVersion'];

function csvCell(v: unknown): string {
  const s = v == null ? '' : String(v);
  // Quote everything; neutralise leading =,+,-,@ so spreadsheets don't run it as a formula.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** "CSV exportieren" in the list view of Newsletter-Abonnent (all entries, all statuses). */
export function NewsletterExport() {
  const { get } = useFetchClient();
  const [busy, setBusy] = React.useState(false);

  if (typeof window === 'undefined' || !window.location.pathname.includes(UID)) return null;

  async function handleExport() {
    setBusy(true);
    try {
      const { data } = await get<{ subscribers?: Record<string, unknown>[] }>('/newsletter-export/subscribers');
      const rows = data?.subscribers ?? [];
      const csv = [COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => csvCell(r[c])).join(','))].join('\r\n');
      const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `newsletter-abonnenten-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="secondary" onClick={handleExport} loading={busy}>
      CSV exportieren
    </Button>
  );
}
