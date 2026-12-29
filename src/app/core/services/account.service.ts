import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Api } from '../api/api';
import { Session } from '../auth/session';
import { Account, AccountFields, EmailChange, EmailPreferences, SessionAnswer } from '../models/account';

/** The signed-in member's own identity, address and password (`/api/account/…`), and the forgotten password. */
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

  /** Mails a link, if an account has this address: the answer never says. */
  askPasswordReset(email: string): Observable<null> {
    return this.api.post<null>('/auth/password-reset', { email });
  }

  /** Ends every session of the account; opens none. */
  resetPassword(token: string, newPassword: string): Observable<null> {
    return this.api.post<null>('/auth/password-reset/confirm', { token, newPassword });
  }

  emailPreferences(): Observable<EmailPreferences> {
    return this.api.get<EmailPreferences>('/account/email-preferences');
  }

  /** Mails of a kind switched off that had not left yet are not sent. */
  saveEmailPreferences(preferences: EmailPreferences): Observable<EmailPreferences> {
    return this.api.put<EmailPreferences>('/account/email-preferences', preferences);
  }

  /** The change of address that waits for its link. */
  emailChange(): Observable<EmailChange> {
    return this.api.get<EmailChange>('/account/email/change');
  }

  /** Mails a link to the new address; the link before stops working. */
  askEmailChange(newEmail: string, currentPassword: string): Observable<EmailChange> {
    return this.api.post<EmailChange>('/account/email', { newEmail, currentPassword });
  }

  cancelEmailChange(): Observable<null> {
    return this.api.delete('/account/email/change');
  }

  confirmEmailChange(token: string): Observable<Account> {
    return this.api.post<Account>('/account/email/confirm', { token }).pipe(tap((a) => this.session.updated(a)));
  }
}
