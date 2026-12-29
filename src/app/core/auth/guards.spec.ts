import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { Access } from './access';
import { Platform } from '../services/platform.service';
import { featureGuard, guestGuard, permissionGuard, staffGuard } from './guards';
import { Session } from './session';

/** Each guard run as the router runs it: an inject() after an await throws NG0203 here too. */
describe('guards of a signed-in staff member', () => {
  const off = new Set<string>();
  afterEach(() => off.clear());
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: Session,
          useValue: { ready: async () => ({ role: 'SUPER_ADMIN' }), role: () => 'SUPER_ADMIN' },
        },
        { provide: Access, useValue: { ready: async () => undefined, canAny: () => false } },
        { provide: Platform, useValue: { ready: Promise.resolve(), disabled: () => off } },
      ],
    }),
  );
  const run = (guard: CanActivateFn) =>
    TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url: '/bookings' } as RouterStateSnapshot),
    );

  it('lets them in once the permissions are loaded', async () => {
    expect(await run(staffGuard)).toBe(true);
  });

  it('sends them to the overview from a page they may not open', async () => {
    expect(String(await run(permissionGuard('PAYOUTS_MANAGE')))).toBe('/');
  });

  it('opens a function of the platform, and sends them to the overview while it is off', async () => {
    expect(await run(featureGuard('PRICE_PREDICTIONS'))).toBe(true);
    off.add('PRICE_PREDICTIONS');
    expect(String(await run(featureGuard('PRICE_PREDICTIONS')))).toBe('/');
  });

  it('sends them from the login to the overview', async () => {
    expect(String(await run(guestGuard))).toBe('/');
  });
});
