import { getTranslations } from 'next-intl/server';
import type { MatrixDataset, MatrixRelease, MatrixResult } from '@/lib/pqc-lagebild';

// Column order and labels; a column is shown only if some release in the table has it.
const SERVER_COLS: [string, string][] = [
  ['nginx-server', 'nginx'], ['apache-server', 'Apache'], ['postfix-server', 'Postfix'], ['openssh-server', 'OpenSSH'],
  ['schannel-server', 'Schannel'],
];
const CLIENT_COLS: [string, string][] = [
  ['openssl-client', 'OpenSSL'], ['curl-client', 'curl'], ['python-client', 'Python'], ['openssh-client', 'OpenSSH'],
  ['powershell-client', 'PowerShell'], ['dotnet-client', '.NET'], ['urlsession-client', 'URLSession'],
  ['network-framework-client', 'Network.framework'],
];
const DISTRO_ORDER = ['windows', 'macos', 'debian', 'ubuntu', 'rhel', 'almalinux', 'rockylinux', 'oraclelinux', 'centos-stream',
  'fedora', 'amazonlinux', 'sles', 'opensuse-leap', 'opensuse-tumbleweed', 'archlinux', 'alpine'];

// Short, language-neutral names (the dataset's own names can be long or localized).
const DISPLAY: Record<string, string> = {
  debian: 'Debian', ubuntu: 'Ubuntu', almalinux: 'AlmaLinux', rockylinux: 'Rocky Linux', oraclelinux: 'Oracle Linux',
  'centos-stream': 'CentOS Stream', fedora: 'Fedora', amazonlinux: 'Amazon Linux', sles: 'SLES',
  'opensuse-leap': 'openSUSE Leap', 'opensuse-tumbleweed': 'openSUSE Tumbleweed', archlinux: 'Arch Linux', alpine: 'Alpine',
};

function detail(r: MatrixResult): string {
  const parts: string[] = [];
  if (r.version) parts.push(String(r.version));
  if (r.group) parts.push(String(r.group));
  if (Array.isArray(r.keyShares) && r.keyShares.length) parts.push(`key shares: ${r.keyShares.join(', ')}`);
  if (Array.isArray(r.kex) && r.kex.length) parts.push(`kex: ${r.kex.slice(0, 3).join(', ')}${r.kex.length > 3 ? ', …' : ''}`);
  if (r.error) parts.push(String(r.error));
  return parts.join(', ');
}

interface Labels { yes: string; no: string; na: string; naShort: string; pq: string; classic: string }

function ResultCell({ r, labels }: { r: MatrixResult | undefined; labels: Labels }) {
  if (!r || r.status === 'error' || r.status === 'skipped' || r.pq == null) {
    return <abbr className="note no-underline" title={r ? detail(r) || labels.na : labels.na}>{labels.naShort}</abbr>;
  }
  return (
    <span
      title={[r.pq ? labels.pq : labels.classic, detail(r)].filter(Boolean).join(': ')}
      className={`inline-block min-w-13 border-2 px-2 py-0.5 text-center text-sm ${r.pq ? 'border-safe bg-safe text-bg-base' : 'border-vul'}`}
    >
      {r.pq ? labels.yes : labels.no}
    </span>
  );
}

/** "OpenSSL 3.5.9 29 Sep 2026 (Library: …)" → "3.5.9" */
function shortVersion(v: string | null | undefined): string | null {
  if (!v) return null;
  return /\d+\.\d+(?:\.\d+)?[a-z]?/.exec(v)?.[0] ?? null;
}

function sortReleases(list: MatrixRelease[]): MatrixRelease[] {
  const rank = (d: string) => { const i = DISTRO_ORDER.indexOf(d.toLowerCase()); return i < 0 ? DISTRO_ORDER.length : i; };
  return [...list].sort((a, b) => rank(a.distro) - rank(b.distro) || a.distro.localeCompare(b.distro)
    || b.version.localeCompare(a.version, undefined, { numeric: true }));
}

async function Table({ releases, caption, locale, showOpenssl }: { releases: MatrixRelease[]; caption: string; locale: string; showOpenssl: boolean }) {
  const t = await getTranslations({ locale, namespace: 'pqcLagebild' });
  const has = (k: string) => releases.some((r) => r.results?.[k]);
  const servers = SERVER_COLS.filter(([k]) => has(k));
  const clients = CLIENT_COLS.filter(([k]) => has(k));
  const labels: Labels = {
    yes: t('matrix.yes'), no: t('matrix.no'), na: t('matrix.na'), naShort: t('matrix.naShort'),
    pq: t('matrix.legendPq'), classic: t('matrix.legendClassic'),
  };
  const cols = [...servers, ...clients];

  return (
    <div role="region" aria-label={caption} tabIndex={0} className="overflow-x-auto">
      <table className="tbl tbl-tight" style={{ minWidth: 220 + 88 * cols.length }}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" rowSpan={2}>{t('matrix.release')}</th>
            {servers.length > 0 && <th scope="colgroup" colSpan={servers.length} className="!border-b-0">{t('matrix.servers')}</th>}
            {clients.length > 0 && <th scope="colgroup" colSpan={clients.length} className="!border-b-0">{t('matrix.clients')}</th>}
          </tr>
          <tr>{cols.map(([k, label]) => <th key={k} scope="col" className="!font-medium">{label}</th>)}</tr>
        </thead>
        <tbody>
          {releases.map((r) => {
            const openssl = showOpenssl ? shortVersion(r.packages?.openssl) : null;
            const notes = [r.lts && 'LTS', r.rolling && 'rolling', openssl && `OpenSSL ${openssl}`].filter(Boolean).join(', ');
            return (
              <tr key={r.id}>
                <th scope="row" className="whitespace-nowrap">
                  {DISPLAY[r.distro] ?? r.name ?? r.distro}{r.rolling ? '' : ` ${r.version}`}
                  {notes && <span className="note block font-normal">{notes}</span>}
                </th>
                {cols.map(([k]) => <td key={k}><ResultCell r={r.results?.[k]} labels={labels} /></td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default async function MatrixTable({ matrix, locale }: { matrix: MatrixDataset; locale: string }) {
  const t = await getTranslations({ locale, namespace: 'pqcLagebild' });
  const runner = matrix.releases.filter((r) => r.source === 'github-hosted-runner');
  // one table per system family, so every table only has columns that exist on that system
  const groups: [string, MatrixRelease[], boolean][] = [
    [t('matrix.windowsTitle'), sortReleases(runner.filter((r) => r.distro === 'windows')), false],
    [t('matrix.macosTitle'), sortReleases(runner.filter((r) => r.distro === 'macos')), false],
    [t('matrix.linuxTitle'), sortReleases(matrix.releases.filter((r) => r.source !== 'github-hosted-runner')), true],
  ];
  return (
    <div className="flex flex-col gap-10">
      {groups.filter(([, list]) => list.length > 0).map(([title, list, linux]) => (
        <div key={title}>
          <h3 className="mb-2 text-[1.3rem]">{title}</h3>
          <Table releases={list} caption={title} locale={locale} showOpenssl={linux} />
        </div>
      ))}
    </div>
  );
}
