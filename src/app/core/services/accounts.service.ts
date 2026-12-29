import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { ManagedAccount } from '../models/account';
import { AccountKind, AnyProfile } from '../models/admin';

/**
 * Marketplace accounts (`/api/admin/clients`, `/artisans`, `/guides`, `/dmcs`): one shape for
 * the four kinds. `{id}` is the profile id, not the account's `userId`.
 */
@Injectable({ providedIn: 'root' })
export class AccountsService {
  private readonly api = inject(Api);

  list<T extends AnyProfile>(kind: AccountKind, query: Query): Observable<Page<T>> {
    return this.api.page<T>(`/admin/${kind}`, query);
  }

  get<T extends AnyProfile>(kind: AccountKind, id: string): Observable<T> {
    return this.api.get<T>(`/admin/${kind}/${id}`);
  }

  create<T extends AnyProfile>(kind: AccountKind, body: unknown): Observable<T> {
    return this.api.post<T>(`/admin/${kind}`, body);
  }

  update<T extends AnyProfile>(kind: AccountKind, id: string, body: unknown): Observable<T> {
    return this.api.put<T>(`/admin/${kind}/${id}`, body);
  }

  /** Not for DMCs, which cannot sign in anyway. */
  suspend<T extends AnyProfile>(kind: AccountKind, id: string, reason: string | null): Observable<T> {
    return this.api.post<T>(`/admin/${kind}/${id}/suspend`, reason ? { reason } : {});
  }

  reactivate<T extends AnyProfile>(kind: AccountKind, id: string): Observable<T> {
    return this.api.post<T>(`/admin/${kind}/${id}/reactivate`);
  }

  /** Confirms the address without its link, for any account by its `userId`. Nobody gets a mail. */
  confirmEmail(userId: string): Observable<ManagedAccount> {
    return this.api.put<ManagedAccount>(`/admin/accounts/${userId}/email-verified`, null);
  }

  /** Forgets that the address was refused. If it still does not exist, the next mail says so again. */
  sendMailsAgain(userId: string): Observable<ManagedAccount> {
    return this.api.delete<ManagedAccount>(`/admin/accounts/${userId}/email-undeliverable`);
  }

  /** Closes and anonymises: cannot be undone. */
  close(kind: AccountKind, id: string): Observable<null> {
    return this.api.delete(`/admin/${kind}/${id}`);
  }
}
