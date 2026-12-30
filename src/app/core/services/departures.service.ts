import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { DepartureRequest, DepartureSummary, StaffDeparture, StaffSeat } from '../models/departure';
import { fullName } from '@shared/utils/format';

const DEPARTURES = '/admin/departures';

/** The departures (`docs/admin/departures.md`): a guide writes their own, staff write those of the cooperatives. */
@Injectable({ providedIn: 'root' })
export class DeparturesService {
  private readonly api = inject(Api);

  list(query: Query): Observable<Page<StaffDeparture>> {
    return this.api.page(DEPARTURES, query);
  }

  summary(): Observable<DepartureSummary> {
    return this.api.get(`${DEPARTURES}/summary`);
  }

  one(id: string): Observable<StaffDeparture> {
    return this.api.get(`${DEPARTURES}/${id}`);
  }

  seats(id: string): Observable<StaffSeat[]> {
    return this.api.get(`${DEPARTURES}/${id}/seats`);
  }

  create(cooperativeId: string, artisanId: string, departure: DepartureRequest): Observable<StaffDeparture> {
    return this.api.post(DEPARTURES, { cooperativeId, artisanId, departure });
  }

  update(id: string, departure: DepartureRequest): Observable<StaffDeparture> {
    return this.api.put(`${DEPARTURES}/${id}`, departure);
  }

  /** A guide's first one goes on the site. */
  approve(id: string): Observable<StaffDeparture> {
    return this.api.post(`${DEPARTURES}/${id}/approve`);
  }

  /** A cooperative's leaves with fewer people than its minimum. */
  pause(id: string): Observable<StaffDeparture> {
    return this.api.post(`${DEPARTURES}/${id}/pause`);
  }

  resume(id: string): Observable<StaffDeparture> {
    return this.api.post(`${DEPARTURES}/${id}/resume`);
  }

  confirm(id: string): Observable<StaffDeparture> {
    return this.api.post(`${DEPARTURES}/${id}/confirm`);
  }

  /** For good. The host and the travellers read the reason. */
  cancel(id: string, reason: string): Observable<StaffDeparture> {
    return this.api.post(`${DEPARTURES}/${id}/cancel`, { reason });
  }

  remove(id: string, seatId: string): Observable<StaffSeat[]> {
    return this.api.delete(`${DEPARTURES}/${id}/seats/${seatId}`);
  }

  /** The artisans of a cooperative, as visitors see them. */
  artisans(cooperativeId: string): Observable<{ id: string; name: string }[]> {
    return this.api
      .page<{ id: string; firstName: string | null; lastName: string | null }>('/public/artisans', { cooperativeId, limit: 100 })
      .pipe(map((p) => p.items.map((a) => ({ id: a.id, name: fullName(a.firstName, a.lastName) }))));
  }
}
