import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { Deal, DealRequest, NetworkResults, Partner, PartnerApplication, PartnerKind, PartnerReport, PartnerRequest } from '../models/network';

const NETWORK = '/admin/network';

/** The partners around a departure, who sells it, and what the pilot gave (`docs/admin/network.md`). */
@Injectable({ providedIn: 'root' })
export class NetworkService {
  private readonly api = inject(Api);

  partners(query: Query): Observable<Page<Partner>> {
    return this.api.page(`${NETWORK}/partners`, query);
  }

  partner(id: string): Observable<Partner> {
    return this.api.get(`${NETWORK}/partners/${id}`);
  }

  /** `cooperativeId`: for a cooperative, its page. */
  create(kind: PartnerKind, partner: PartnerRequest, cooperativeId: string | null = null): Observable<Partner> {
    return this.api.post(`${NETWORK}/partners`, { kind, partner, cooperativeId });
  }

  applications(query: Query): Observable<Page<PartnerApplication>> {
    return this.api.page(`${NETWORK}/applications`, query);
  }

  /** They become a partner; what they wrote is erased. */
  accept(id: string, cooperativeId: string | null): Observable<Partner> {
    return this.api.post(`${NETWORK}/applications/${id}/accept`, { cooperativeId });
  }

  decline(id: string): Observable<unknown> {
    return this.api.delete(`${NETWORK}/applications/${id}`);
  }

  update(id: string, partner: PartnerRequest): Observable<Partner> {
    return this.api.put(`${NETWORK}/partners/${id}`, partner);
  }

  /** Read once: the link before stops working. */
  newKey(id: string): Observable<{ key: string }> {
    return this.api.post(`${NETWORK}/partners/${id}/key`);
  }

  suspend(id: string, text: string): Observable<Partner> {
    return this.api.post(`${NETWORK}/partners/${id}/suspend`, { text });
  }

  resume(id: string): Observable<Partner> {
    return this.api.post(`${NETWORK}/partners/${id}/resume`);
  }

  deal(departureId: string): Observable<Deal> {
    return this.api.get(`${NETWORK}/departures/${departureId}`);
  }

  writeDeal(departureId: string, deal: DealRequest): Observable<Deal> {
    return this.api.put(`${NETWORK}/departures/${departureId}`, deal);
  }

  reports(query: Query): Observable<Page<PartnerReport>> {
    return this.api.page(`${NETWORK}/reports`, query);
  }

  closeReport(id: string, text: string): Observable<PartnerReport> {
    return this.api.post(`${NETWORK}/reports/${id}/close`, { text });
  }

  results(from: string, to: string): Observable<NetworkResults> {
    return this.api.get(`${NETWORK}/results`, { from, to });
  }
}
