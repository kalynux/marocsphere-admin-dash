import { StaffRole } from '../models/account';

export type StaffAction = 'VIEW' | 'EDIT' | 'SUSPEND' | 'CLOSE';

/**
 * The permission that acts on a member of `role` (docs/ADMIN-PERMISSIONS.md): the target's role
 * decides. A SUPER_ADMIN is changed only with `SUPER_ADMIN_STAFF_MANAGE`; a DEVELOPER never
 * through the API (`null`).
 */
export function staffPermission(role: StaffRole, action: StaffAction): string | null {
  switch (role) {
    case 'SUPPORT':
      return `SUPPORT_STAFF_${action}`;
    case 'ADMIN_DATA':
      return `DATA_STAFF_${action}`;
    case 'ADMIN':
      return `ADMIN_STAFF_${action}`;
    case 'SUPER_ADMIN':
      return action === 'VIEW' ? 'SUPER_ADMIN_STAFF_VIEW' : 'SUPER_ADMIN_STAFF_MANAGE';
    case 'DEVELOPER':
      return action === 'VIEW' ? 'DEVELOPER_STAFF_VIEW' : null;
  }
}

/** The permission that creates a member of `role`; DEVELOPER accounts are made on the server only. */
export function createPermission(role: StaffRole): string | null {
  switch (role) {
    case 'SUPPORT':
      return 'SUPPORT_STAFF_EDIT';
    case 'ADMIN_DATA':
      return 'DATA_STAFF_EDIT';
    case 'ADMIN':
      return 'ADMIN_STAFF_EDIT';
    case 'SUPER_ADMIN':
      return 'SUPER_ADMIN_STAFF_CREATE';
    case 'DEVELOPER':
      return null;
  }
}

/** Whether `held` allows `action` on someone of `role`. Nobody acts on themselves here. */
export function mayActOn(held: ReadonlySet<string>, role: StaffRole, action: StaffAction, self: boolean): boolean {
  if (self && action !== 'VIEW') return false;
  const permission = staffPermission(role, action);
  return !!permission && held.has(permission);
}
