import { barLength, niceTicks, percent, segments } from './scale';

describe('niceTicks', () => {
  it('gives round steps from zero up to the maximum', () => {
    expect(niceTicks(11)).toEqual([0, 5, 10, 15]);
    expect(niceTicks(100)).toEqual([0, 25, 50, 75, 100]);
    expect(niceTicks(9324)).toEqual([0, 2500, 5000, 7500, 10000]);
    expect(niceTicks(3)).toEqual([0, 1, 2, 3]);
  });

  it('goes under zero for a loss', () => {
    expect(niceTicks(100, -30)).toEqual([-50, 0, 50, 100]);
    expect(niceTicks(0, -8)).toEqual([-8, -6, -4, -2, 0]);
    expect(niceTicks(-5, -8)).toEqual([-8, -6, -4, -2, 0]);
  });

  it('still draws an axis for nothing', () => {
    expect(niceTicks(0)).toEqual([0, 1]);
    expect(niceTicks(NaN)).toEqual([0, 1]);
  });
});

describe('percent and barLength', () => {
  it('rounds shares and survives a zero total', () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(4, 0)).toBe(0);
  });

  it('keeps small values visible and zero empty', () => {
    expect(barLength(5, 10)).toBe(50);
    expect(barLength(1, 1000)).toBe(1);
    expect(barLength(0, 10)).toBe(0);
    expect(barLength(3, 0)).toBe(0);
  });
});

describe('segments', () => {
  it('splits at missing points', () => {
    const runs = segments([1, null, 2, 3, null, null, 4], (p) => p !== null);
    expect(runs).toEqual([[1], [2, 3], [4]]);
    expect(segments([null, null], (p) => p !== null)).toEqual([]);
  });
});
