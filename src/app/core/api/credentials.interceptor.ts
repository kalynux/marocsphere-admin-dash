import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { API_ORIGIN } from './api-origin';
import { Access } from '../auth/access';
import { Session } from '../auth/session';

/**
 * Sends the session cookie (`ms_session`, httpOnly, D-40) with every API call. Any `401` from a
 * signed-in route means the session is over; any `403` means the member's permissions may have
 * changed (a SUPER_ADMIN edited their matrix), so they are asked again and the menu follows.
 */
export const credentialsInterceptor: HttpInterceptorFn = (req, next) => {
  const origin = inject(API_ORIGIN);
  if (!req.url.startsWith(origin)) return next(req);
  const session = inject(Session);
  const access = inject(Access);
  return next(req.clone({ withCredentials: true })).pipe(
    tap({
      error: (e: unknown) => {
        if (!(e instanceof HttpErrorResponse) || req.url.includes('/api/auth/')) return;
        if (e.status === 401) {
          session.ended();
          access.clear();
        } else if (e.status === 403 && !req.url.endsWith('/api/account/permissions')) {
          void access.refresh();
        }
      },
    }),
  );
};
