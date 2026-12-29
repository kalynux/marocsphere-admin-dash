import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { ListingKind, ListingRow, StaffListing } from '../models/listing';

/** Products and experiences as staff see them, drafts and hidden ones included (`CATALOG_VIEW`, `CATALOG_MODERATE`). */
@Injectable({ providedIn: 'root' })
export class ListingsService {
  private readonly api = inject(Api);

  list(kind: ListingKind, query: Query): Observable<Page<ListingRow>> {
    return this.api.page<ListingRow>(`/admin/${kind}`, query);
  }

  /** Deleted ones too. */
  get(kind: ListingKind, id: string): Observable<StaffListing> {
    return this.api.get<StaffListing>(`/admin/${kind}/${id}`);
  }

  /** Its artisan or guide reads the reason. Again with another reason changes the reason. */
  hide(kind: ListingKind, id: string, reason: string): Observable<StaffListing> {
    return this.api.post<StaffListing>(`/admin/${kind}/${id}/hide`, { reason });
  }

  unhide(kind: ListingKind, id: string): Observable<StaffListing> {
    return this.api.post<StaffListing>(`/admin/${kind}/${id}/unhide`);
  }
}
