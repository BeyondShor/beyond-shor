/**
 * Deadlines and targets for the "what if Q-Day comes earlier" table, each the
 * end of the given year. Sources are on the timeline page.
 */
export interface Deadline { year: number; de: string; en: string }

export const DEADLINES: Deadline[] = [
  { year: 2027, de: 'Cloudflare: alle Produkte quantensicher', en: 'Cloudflare: all products quantum-safe' },
  { year: 2027, de: 'Microsoft: kritische Produkte hybrid', en: 'Microsoft: critical products hybrid' },
  { year: 2029, de: 'Google: eigene Systeme umgestellt', en: 'Google: its own systems migrated' },
  { year: 2030, de: 'EU: Hochrisiko-Anwendungen migriert', en: 'EU: high-risk use cases migrated' },
  { year: 2030, de: 'NIST: RSA und ECC abgekündigt', en: 'NIST: RSA and ECC deprecated' },
  { year: 2031, de: 'BSI: klassische Schlüsseleinigung nur noch hybrid', en: 'BSI: classical key agreement only as part of a hybrid' },
  { year: 2031, de: 'CNSA 2.0: Pflicht in US-Sicherheitssystemen', en: 'CNSA 2.0: mandatory in US national security systems' },
  { year: 2035, de: 'NIST: RSA und ECC untersagt', en: 'NIST: RSA and ECC disallowed' },
];

export const QDAY_MIN = 2028;
export const QDAY_MAX = 2040;

export type DeadlineStatus = 'inTime' | 'close' | 'late';

export function deadlineStatus(year: number, qday: number): DeadlineStatus {
  if (year < qday) return 'inTime';
  return year === qday ? 'close' : 'late';
}
