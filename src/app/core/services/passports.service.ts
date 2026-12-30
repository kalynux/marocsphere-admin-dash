import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { Passport, PassportRequest } from '../models/passport';

const PASSPORTS = '/admin/passports';

/** What the QR code of an object opens (`docs/admin/passports.md`). */
@Injectable({ providedIn: 'root' })
export class PassportsService {
  private readonly api = inject(Api);

  list(query: Query): Observable<Page<Passport>> {
    return this.api.page(PASSPORTS, query);
  }

  one(id: string): Observable<Passport> {
    return this.api.get(`${PASSPORTS}/${id}`);
  }

  create(productId: string, passport: PassportRequest): Observable<Passport> {
    return this.api.post(PASSPORTS, { productId, passport });
  }

  update(id: string, passport: PassportRequest): Observable<Passport> {
    return this.api.put(`${PASSPORTS}/${id}`, passport);
  }

  publish(id: string): Observable<Passport> {
    return this.api.post(`${PASSPORTS}/${id}/publish`);
  }

  /** Off the site. The number stays its own. */
  withdraw(id: string): Observable<Passport> {
    return this.api.post(`${PASSPORTS}/${id}/withdraw`);
  }
}
