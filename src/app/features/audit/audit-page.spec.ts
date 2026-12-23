import { dayEnd, dayStart } from './audit-page';

describe('audit day bounds', () => {
  it('starts a day at midnight in Morocco', () => {
    expect(dayStart('2026-12-23')).toBe('2026-12-22T23:00:00.000Z');
    expect(dayEnd('2026-12-23')).toBe('2026-12-23T23:00:00.000Z');
  });

  it('ignores anything but a date', () => {
    expect(dayStart('')).toBeUndefined();
    expect(dayEnd('23/12/2026')).toBeUndefined();
  });
});
