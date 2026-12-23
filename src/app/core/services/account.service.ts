import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Api } from '../api/api';
import { Session } from '../auth/session';
import { Account, AccountFields, SessionAnswer } from '../models/account';

/** The signed-in member's own identity and password (`/api/account/…`). */
@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly api = inject(Api);
  private readonly session = inject(Session);

  update(fields: AccountFields): Observable<Account> {
    return this.api.put<Account>('/account/me', fields).pipe(tap((a) => this.session.updated(a)));
  }

  /** Ends every other session; this browser gets a new cookie. */
  changePassword(currentPassword: string, newPassword: string): Observable<SessionAnswer> {
    return this.api
      .put<SessionAnswer>('/account/password', { currentPassword, newPassword })
      .pipe(tap((a) => this.session.updated(a.user)));
  }
}
