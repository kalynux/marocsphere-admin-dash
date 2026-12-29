import { dayEnd, dayStart, monthLabel, periodProblem, presetPeriod, today } from './period';

describe('day bounds', () => {
  it('starts a day at midnight in Morocco', () => {
    expect(dayStart('2026-12-23')).toBe('2026-12-22T23:00:00.000Z');
    expect(dayEnd('2026-12-23')).toBe('2026-12-23T23:00:00.000Z');
  });

  it('ignores anything but a date', () => {
    expect(dayStart('')).toBeUndefined();
    expect(dayEnd('23/12/2026')).toBeUndefined();
  });
});

describe('periods', () => {
  it('takes the day in Morocco', () => {
    expect(today(new Date('2026-07-31T23:30:00Z'))).toBe('2026-08-01');
  });

  it('gives the usual periods, over the turn of a year too', () => {
    expect(presetPeriod('THIS_MONTH', '2026-12-29')).toEqual({ from: '2026-12-01', to: '2026-12-29' });
    expect(presetPeriod('LAST_MONTH', '2027-01-15')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(presetPeriod('LAST_MONTH', '2028-03-31')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(presetPeriod('THIS_YEAR', '2026-12-29')).toEqual({ from: '2026-01-01', to: '2026-12-29' });
    expect(presetPeriod('LAST_YEAR', '2026-12-29')).toEqual({ from: '2025-01-01', to: '2025-12-31' });
  });

  it('says why a period would be refused', () => {
    expect(periodProblem({ from: '2024-01-31', to: '2026-12-01' })).toBeNull();
    expect(periodProblem({ from: '2023-12-31', to: '2026-12-01' })).toBe('TOO_LONG');
    expect(periodProblem({ from: '2026-12-02', to: '2026-12-01' })).toBe('ORDER');
    expect(periodProblem({ from: '1999-12-31', to: '2000-01-01' })).toBe('YEAR');
    expect(periodProblem({ from: '', to: '2000-01-01' })).toBe('MISSING');
  });

  it('names a month', () => {
    expect(monthLabel('2026-12', 'en-GB')).toBe('Dec 26');
  });
});
