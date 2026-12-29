import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { environment } from '@env/environment';
import { Access } from './access';
import { Feature, Platform } from '../services/platform.service';
import { Session, isStaff } from './session';

// Every inject() comes before the first await: after it, the injection context is gone and
// Angular throws NG0203 (a blank page for every signed-in member, found on the deploy rehearsal).

/** Where someone who is not staff works instead (D-36). */
export function elsewhere(role: string): string {
  if (role === 'ARTISAN' || role === 'GUIDE') return environment.partnerDashUrl;
  return `${environment.siteUrl}/account`;
}

/**
 * The dashboard: a signed-in staff member, whose permissions are then loaded. A visitor goes to
 * the login, which brings them back (`?next=`); anyone else goes to their own app.
 */
export const staffGuard: CanActivateFn = async (_route, state) => {
  const router = inject(Router);
  const session = inject(Session);
  const access = inject(Access);
  const user = await session.ready();
  if (!user) return router.createUrlTree(['/login'], { queryParams: { next: state.url } });
  if (!isStaff(user.role)) {
    window.location.assign(elsewhere(user.role));
    return false;
  }
  await access.ready();
  return true;
};

/** A page that needs one of these permissions; without, back to the overview. */
export function permissionGuard(...permissions: string[]): CanActivateFn {
  return async () => {
    const access = inject(Access);
    const router = inject(Router);
    await access.ready();
    return access.canAny(...permissions) || router.parseUrl('/');
  };
}

/** A page the owner may turn off; while it is off, back to the overview. */
export function featureGuard(feature: Feature): CanActivateFn {
  return async () => {
    const platform = inject(Platform);
    const router = inject(Router);
    await platform.ready;
    return !platform.disabled().has(feature) || router.parseUrl('/');
  };
}

/** The support inbox: the SUPPORT role's own work, outside the matrix (D-65). */
export const supportGuard: CanActivateFn = () =>
  inject(Session).role() === 'SUPPORT' || inject(Router).parseUrl('/');

/** The login: someone already signed in goes on. */
export const guestGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const user = await inject(Session).ready();
  if (!user) return true;
  if (isStaff(user.role)) return router.parseUrl('/');
  window.location.assign(elsewhere(user.role));
  return false;
};
