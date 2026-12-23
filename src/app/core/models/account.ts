export type Role =
  | 'CLIENT'
  | 'ARTISAN'
  | 'GUIDE'
  | 'DMC'
  | 'SUPPORT'
  | 'ADMIN'
  | 'ADMIN_DATA'
  | 'SUPER_ADMIN'
  | 'DEVELOPER';

/** The roles this app is for (D-64): staff, highest level first. */
export const STAFF_ROLES = ['DEVELOPER', 'SUPER_ADMIN', 'ADMIN', 'ADMIN_DATA', 'SUPPORT'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export type AccountStatus = 'ENABLED' | 'SUSPENDED' | 'CLOSED';
export const ACCOUNT_STATUSES: AccountStatus[] = ['ENABLED', 'SUSPENDED', 'CLOSED'];

/** The signed-in user (`GET /api/account/me`, the login answer). */
export interface Account {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
  phone: string | null;
  nationality: string | null;
  preferredLanguage: string;
  profileId: string | null;
  createdAt: string;
}

export interface SessionAnswer {
  user: Account;
  expiresAt: string;
}

/** `PUT /api/account/me`, and the identity an admin changes: a field left out is cleared. */
export interface AccountFields {
  firstName: string;
  lastName: string;
  phone: string | null;
  nationality: string | null;
  preferredLanguage: string | null;
}

/** Creating an account: the sign-up fields with a first password (none for a DMC). */
export interface NewAccountFields extends AccountFields {
  email: string;
  password?: string;
}

/** The person behind a profile, as staff see it (`account` in every admin list). */
export interface ManagedAccount {
  userId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  nationality: string | null;
  preferredLanguage: string | null;
  status: AccountStatus;
  suspendedAt: string | null;
  suspendedReason: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

/** `GET /api/account/permissions`. */
export interface MyPermissions {
  role: Role;
  level: number | null;
  staff: boolean;
  permissions: string[];
}

/** A postal address: a client's, a pick-up address, an order's delivery address. */
export interface Address {
  id?: string | null;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  postalCode?: string | null;
  countryCode: string;
  isDefault?: boolean | null;
}
