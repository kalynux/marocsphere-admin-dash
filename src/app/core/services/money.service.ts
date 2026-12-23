import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { AdminPayment, BeneficiaryType, Due, Earning, Payout, PayoutRun } from '../models/admin';

/** Payments, the earnings ledger and payouts to artisans and guides (3.12). */
@Injectable({ providedIn: 'root' })
export class MoneyService {
  private readonly api = inject(Api);

  payments(query: Query): Observable<Page<AdminPayment>> {
    return this.api.page<AdminPayment>('/admin/payments', query);
  }

  payment(id: string): Observable<AdminPayment> {
    return this.api.get<AdminPayment>(`/admin/payments/${id}`);
  }

  earnings(query: Query): Observable<Page<Earning>> {
    return this.api.page<Earning>('/admin/earnings', query);
  }

  /** Who is owed what now, largest first. */
  due(): Observable<Due[]> {
    return this.api.get<Due[]>('/admin/earnings/due');
  }

  payouts(query: Query): Observable<Page<Payout>> {
    return this.api.page<Payout>('/admin/payouts', query);
  }

  payout(id: string): Observable<Payout> {
    return this.api.get<Payout>(`/admin/payouts/${id}`);
  }

  pay(beneficiaryType: BeneficiaryType, beneficiaryId: string): Observable<Payout> {
    return this.api.post<Payout>('/admin/payouts', { beneficiaryType, beneficiaryId });
  }

  payEveryone(): Observable<PayoutRun> {
    return this.api.post<PayoutRun>('/admin/payouts/run');
  }

  markPaid(id: string, bankReference: string): Observable<Payout> {
    return this.api.post<Payout>(`/admin/payouts/${id}/mark-paid`, { bankReference });
  }

  markFailed(id: string, reason: string): Observable<Payout> {
    return this.api.post<Payout>(`/admin/payouts/${id}/mark-failed`, { reason });
  }
}
