/** Display and input helpers. Every time is shown in Morocco's time zone, where sessions take place. */

export const ZONE = 'Africa/Casablanca';

/** The number and date locale of an interface language. */
export function localeOf(lang: string | null | undefined): string {
  switch (lang) {
    case 'en':
      return 'en-GB';
    case 'ar':
      return 'ar-MA';
    default:
      return 'fr-FR';
  }
}

/** Centimes (`45050`) as `450,50 MAD`; another currency only for a fee of the payment service. */
export function formatMad(centimes: number | null | undefined, locale = 'fr-FR', currency = 'MAD'): string {
  if (centimes === null || centimes === undefined) return '';
  const value = centimes / 100;
  const text = new Intl.NumberFormat(locale, {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
  return `${text} ${currency.toUpperCase()}`;
}

/** What a staff member types (`450`, `450,5`, `450.50`) as centimes; `null` when it is not an amount. */
export function toCentimes(text: string | number | null | undefined): number | null {
  if (text === null || text === undefined) return null;
  const clean = String(text).trim().replace(/\s/g, '').replace(',', '.');
  if (clean === '' || !/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

/** Centimes as the text of an amount field (`45050` → `450.50`, `45000` → `450`). */
export function fromCentimes(centimes: number | null | undefined): string {
  if (centimes === null || centimes === undefined) return '';
  return centimes % 100 === 0 ? String(centimes / 100) : (centimes / 100).toFixed(2);
}

export function formatDateTime(iso: string | null | undefined, locale = 'fr-FR', timeZone = ZONE): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(locale, { timeZone, dateStyle: 'medium', timeStyle: 'short' });
}

export function formatDate(iso: string | null | undefined, locale = 'fr-FR', timeZone = ZONE): string {
  if (!iso) return '';
  // A plain `YYYY-MM-DD` is a calendar day, in no zone: shown as it is, never shifted.
  const plain = iso.length === 10;
  const d = new Date(plain ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(locale, { timeZone: plain ? 'UTC' : timeZone, day: 'numeric', month: 'short', year: 'numeric' });
}

/** A wait in seconds as whole minutes, rounded up: `61` → `2 minutes`. */
export function formatWait(seconds: number, locale = 'fr-FR'): string {
  return new Intl.NumberFormat(locale, { style: 'unit', unit: 'minute', unitDisplay: 'long' }).format(Math.max(1, Math.ceil(seconds / 60)));
}

/** Minutes as `2 h`, `1 h 30`, `45 min`. */
export function formatDuration(minutes: number | null | undefined): string {
  if (!minutes) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}

export function fullName(first: string | null | undefined, last: string | null | undefined): string {
  return `${first ?? ''} ${last ?? ''}`.trim();
}

/** A comma- or line-separated list as its trimmed, non-empty entries. */
export function splitList(text: string | null | undefined, separator: RegExp = /[,\n]/): string[] {
  return (text ?? '')
    .split(separator)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** A number field's value, or `null` when empty. */
export function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** A country code in capitals; anything longer (`Marocaine`, typed at sign-up) stays as it is. */
export function nationalityOf(text: string): string | null {
  const t = textOrNull(text);
  return t?.length === 2 ? t.toUpperCase() : t;
}

/** A text field's value, trimmed, or `null` when blank. */
export function textOrNull(value: string | null | undefined): string | null {
  const t = (value ?? '').trim();
  return t === '' ? null : t;
}

/** An address as its lines, whatever is missing left out. */
export function addressLines(a: Partial<Record<'fullName' | 'line1' | 'line2' | 'postalCode' | 'city' | 'countryCode' | 'phone', string | null>>): string[] {
  const town = [a.postalCode, a.city].filter(Boolean).join(' ');
  return [a.fullName, a.line1, a.line2, [town, a.countryCode].filter(Boolean).join(', '), a.phone].filter((l): l is string => !!l);
}
