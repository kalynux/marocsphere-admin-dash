import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { ApiError } from './api-error';
import { API_ORIGIN } from './api-origin';
import { report } from '../errors/error-reports';
import { Access } from '../auth/access';
import { Session } from '../auth/session';

/**
 * Sends the session cookie (`ms_session`, httpOnly, D-40) with every API call. Any `401` from a
 * signed-in route means the session is over; any `403` means the member's permissions may have
 * changed (a SUPER_ADMIN edited their matrix), so they are asked again and the menu follows.
 * An answer from `500` is reported to the team here, whatever the page does with it.
 */
export const credentialsInterceptor: HttpInterceptorFn = (req, next) => {
  const origin = inject(API_ORIGIN);
  if (!req.url.startsWith(origin)) return next(req);
  const session = inject(Session);
  const access = inject(Access);
  return next(req.clone({ withCredentials: true })).pipe(
    tap({
      error: (e: unknown) => {
        if (!(e instanceof HttpErrorResponse)) return;
        if (e.status >= 500) {
          const error = ApiError.from(e);
          report({ name: 'ApiError', message: `${req.method} ${req.url.slice(origin.length)}: ${e.status} ${error.code}`, requestId: error.requestId });
        }
        if (req.url.includes('/api/auth/')) return;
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
