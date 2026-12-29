import { ZONE } from './format';

/** Periods of whole days, as `YYYY-MM-DD` texts: no time zone can shift them. */
export interface Period {
  from: string;
  to: string;
}

export const PRESETS = ['THIS_MONTH', 'LAST_MONTH', 'THIS_YEAR', 'LAST_YEAR'] as const;
export type Preset = (typeof PRESETS)[number];

/** The most months the API counts at once. */
const MAX_MONTHS = 36;

/**
 * A day typed in a date field, as the instant it starts in Morocco at UTC+1 (the clock moves to
 * UTC+0 during Ramadan: a bound is then an hour off, which a filter can live with).
 */
export function dayStart(day: string): string | undefined {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T00:00:00+01:00`).toISOString() : undefined;
}

/** The day after, so a "to" date includes the whole day. */
export function dayEnd(day: string): string | undefined {
  const start = dayStart(day);
  return start ? new Date(new Date(start).getTime() + 86_400_000).toISOString() : undefined;
}

/** Today in Morocco. */
export function today(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function presetPeriod(preset: Preset, day: string): Period {
  const [year, month] = day.split('-').map(Number);
  switch (preset) {
    case 'THIS_MONTH':
      return { from: iso(year, month, 1), to: day };
    case 'LAST_MONTH':
      // The day 0 of a month is the last of the one before.
      return { from: iso(year, month - 1, 1), to: iso(year, month, 0) };
    case 'THIS_YEAR':
      return { from: iso(year, 1, 1), to: day };
    case 'LAST_YEAR':
      return { from: iso(year - 1, 1, 1), to: iso(year - 1, 12, 31) };
  }
}

/** Why the API would refuse this period, or `null`. */
export function periodProblem({ from, to }: Period): 'MISSING' | 'ORDER' | 'TOO_LONG' | 'YEAR' | null {
  if (!from || !to) return 'MISSING';
  if ([from, to].some((d) => d.length !== 10 || d < '2000-01-01' || d > '2100-12-31')) return 'YEAR';
  if (to < from) return 'ORDER';
  const months = (d: string) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
  return months(to) - months(from) >= MAX_MONTHS ? 'TOO_LONG' : null;
}

/** `2026-12` as `déc. 26`. */
export function monthLabel(month: string, locale: string): string {
  return new Date(`${month}-01T12:00:00Z`).toLocaleDateString(locale, { timeZone: 'UTC', month: 'short', year: '2-digit' });
}

function iso(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}
