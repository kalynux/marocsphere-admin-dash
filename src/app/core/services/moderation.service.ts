import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { AdminPlatformReview, AdminReview } from '../models/admin';

/** Reviews of artisans and guides (hidden, never deleted) and reviews of MarocSphere. */
@Injectable({ providedIn: 'root' })
export class ModerationService {
  private readonly api = inject(Api);

  reviews(query: Query): Observable<Page<AdminReview>> {
    return this.api.page<AdminReview>('/admin/reviews', query);
  }

  review(id: string): Observable<AdminReview> {
    return this.api.get<AdminReview>(`/admin/reviews/${id}`);
  }

  /** The author reads the reason; again changes it. */
  hide(id: string, reason: string): Observable<AdminReview> {
    return this.api.post<AdminReview>(`/admin/reviews/${id}/hide`, { reason });
  }

  unhide(id: string): Observable<AdminReview> {
    return this.api.post<AdminReview>(`/admin/reviews/${id}/unhide`);
  }

  platformReviews(query: Query): Observable<Page<AdminPlatformReview>> {
    return this.api.page<AdminPlatformReview>('/admin/platform-reviews', query);
  }

  approve(id: string): Observable<AdminPlatformReview> {
    return this.api.post<AdminPlatformReview>(`/admin/platform-reviews/${id}/approve`);
  }

  reject(id: string, reason: string | null): Observable<AdminPlatformReview> {
    return this.api.post<AdminPlatformReview>(`/admin/platform-reviews/${id}/reject`, reason ? { reason } : {});
  }

  remove(id: string): Observable<null> {
    return this.api.delete(`/admin/platform-reviews/${id}`);
  }
}
