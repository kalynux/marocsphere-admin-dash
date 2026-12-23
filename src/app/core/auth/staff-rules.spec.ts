import { createPermission, mayActOn, staffPermission } from './staff-rules';

describe('staff rules', () => {
  it('maps the target role to its permission', () => {
    expect(staffPermission('SUPPORT', 'SUSPEND')).toBe('SUPPORT_STAFF_SUSPEND');
    expect(staffPermission('ADMIN_DATA', 'EDIT')).toBe('DATA_STAFF_EDIT');
    expect(staffPermission('SUPER_ADMIN', 'CLOSE')).toBe('SUPER_ADMIN_STAFF_MANAGE');
    expect(staffPermission('DEVELOPER', 'EDIT')).toBeNull();
    expect(createPermission('SUPER_ADMIN')).toBe('SUPER_ADMIN_STAFF_CREATE');
    expect(createPermission('DEVELOPER')).toBeNull();
  });

  it('never lets someone act on themselves', () => {
    const held = new Set(['ADMIN_STAFF_EDIT', 'ADMIN_STAFF_VIEW']);
    expect(mayActOn(held, 'ADMIN', 'EDIT', false)).toBe(true);
    expect(mayActOn(held, 'ADMIN', 'EDIT', true)).toBe(false);
    expect(mayActOn(held, 'ADMIN', 'VIEW', true)).toBe(true);
    expect(mayActOn(held, 'DEVELOPER', 'EDIT', false)).toBe(false);
  });
});
