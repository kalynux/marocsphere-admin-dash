import { PermissionRow } from '@core/models/admin';
import { matrixChanges, switchable } from './matrix';

function row(code: string, byDefault: boolean, grantable = true): PermissionRow {
  return { code, group: 'ACCOUNTS', write: false, byDefault, granted: false, revoked: false, effective: byDefault, grantable };
}

describe('matrixChanges', () => {
  const rows = [row('A', true), row('B', true), row('C', false), row('D', false)];

  it('is empty when the wanted set is the defaults', () => {
    expect(matrixChanges(rows, new Set(['A', 'B']))).toEqual({ grants: [], revocations: [] });
  });

  it('grants what is added and revokes what is removed', () => {
    expect(matrixChanges(rows, new Set(['A', 'C']))).toEqual({ grants: ['C'], revocations: ['B'] });
  });
});

describe('switchable', () => {
  it('lets a default go and holds a grant to its ceiling', () => {
    expect(switchable(row('A', true, false))).toBe(true);
    expect(switchable(row('C', false, false))).toBe(false);
    expect(switchable({ ...row('C', false, false), granted: true })).toBe(true);
  });
});
