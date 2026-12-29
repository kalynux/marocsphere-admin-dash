/** Plain helpers for the charts, kept apart so they can be tested without a browser. */

/** Chart inks (dataviz specs, light surface): one series in a sequential blue. */
export const CHART = {
  series: '#257de0',
  grid: '#e7e7e7',
  baseline: '#c2c2c2',
  ink: '#191919',
  inkMuted: '#666666',
  surface: '#ffffff',
} as const;

/**
 * Round axis ticks from 0 up to at least `max`: steps of 1, 2, 2.5 or 5 times a power of ten,
 * about `count` of them. They start under 0 when `min` does (a month can end with a loss).
 * Nothing but zeros gives `[0, 1]`, so an empty chart still has an axis.
 */
export function niceTicks(max: number, min = 0, count = 4): number[] {
  if (!(max > 0) && !(min < 0)) return [0, 1];
  max = Math.max(0, max);
  const rough = (max - Math.min(0, min)) / count;
  const power = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power;
  const ticks: number[] = [];
  for (let k = min < 0 ? Math.floor(min / step) : 0; k * step < max + step / 2 && ticks.length < 50; k++) ticks.push(round(k * step) || 0);
  if (ticks[ticks.length - 1] < max) ticks.push(round(ticks[ticks.length - 1] + step));
  return ticks;
}

/** The share of `value` in `total`, as a whole percent (0 when the total is 0). */
export function percent(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

/** A bar's length in percent of the largest value; a non-zero value gets at least 1%. */
export function barLength(value: number, max: number): number {
  if (!(max > 0) || !(value > 0)) return 0;
  return Math.max(1, (value / max) * 100);
}

/**
 * Splits a series at its missing points: each run of known values is drawn as its own line, so
 * a missing month is a gap, never a slope to zero.
 */
export function segments<T>(points: T[], known: (p: T) => boolean): T[][] {
  const runs: T[][] = [];
  let run: T[] = [];
  for (const p of points) {
    if (known(p)) run.push(p);
    else if (run.length) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length) runs.push(run);
  return runs;
}

function round(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}
