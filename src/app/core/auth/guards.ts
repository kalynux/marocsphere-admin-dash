import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { environment } from '@env/environment';
import { Access } from './access';
import { Session, isStaff } from './session';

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
  const user = await inject(Session).ready();
  if (!user) return router.createUrlTree(['/login'], { queryParams: { next: state.url } });
  if (!isStaff(user.role)) {
    window.location.assign(elsewhere(user.role));
    return false;
  }
  await inject(Access).ready();
  return true;
};

/** A page that needs one of these permissions; without, back to the overview. */
export function permissionGuard(...permissions: string[]): CanActivateFn {
  return async () => {
    const access = inject(Access);
    await access.ready();
    return access.canAny(...permissions) || inject(Router).parseUrl('/');
  };
}

/** The support inbox: the SUPPORT role's own work, outside the matrix (D-65). */
export const supportGuard: CanActivateFn = () => inject(Session).role() === 'SUPPORT' || inject(Router).parseUrl('/');

/** The login: someone already signed in goes on. */
export const guestGuard: CanActivateFn = async () => {
  const user = await inject(Session).ready();
  if (!user) return true;
  if (isStaff(user.role)) return inject(Router).parseUrl('/');
  window.location.assign(elsewhere(user.role));
  return false;
};
