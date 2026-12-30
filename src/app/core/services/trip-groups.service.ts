import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { TripGroup, TripMember, TripSummary } from '../models/trip-group';

const TRIPS = '/admin/community/trips';

/** The travellers' groups (`COMMUNITY_VIEW`, `COMMUNITY_MODERATE`). Their discussions are private: no route reads them. */
@Injectable({ providedIn: 'root' })
export class TripGroupsService {
  private readonly api = inject(Api);

  list(query: Query): Observable<Page<TripGroup>> {
    return this.api.page<TripGroup>(TRIPS, query);
  }

  summary(): Observable<TripSummary> {
    return this.api.get<TripSummary>(`${TRIPS}/summary`);
  }

  one(id: string): Observable<TripGroup> {
    return this.api.get<TripGroup>(`${TRIPS}/${id}`);
  }

  members(id: string): Observable<TripMember[]> {
    return this.api.get<TripMember[]>(`${TRIPS}/${id}/members`);
  }

  /** Its members read the reason. Again with another reason changes the reason. */
  hide(id: string, reason: string): Observable<TripGroup> {
    return this.api.post<TripGroup>(`${TRIPS}/${id}/hide`, { reason });
  }

  unhide(id: string): Observable<TripGroup> {
    return this.api.post<TripGroup>(`${TRIPS}/${id}/unhide`);
  }

  /** The traveller accepts or refuses: nobody is put in a group. */
  invite(id: string, email: string): Observable<TripMember[]> {
    return this.api.post<TripMember[]>(`${TRIPS}/${id}/invitations`, { email });
  }

  /** For good. */
  remove(id: string, memberId: string): Observable<TripMember[]> {
    return this.api.delete<TripMember[]>(`${TRIPS}/${id}/members/${memberId}`);
  }
}
