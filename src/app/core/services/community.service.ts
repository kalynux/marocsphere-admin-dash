import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { InterestGroup, StaffPost } from '../models/community';

/** The travellers' posts and the interest groups (`COMMUNITY_VIEW`). */
@Injectable({ providedIn: 'root' })
export class CommunityService {
  private readonly api = inject(Api);

  posts(query: Query): Observable<Page<StaffPost>> {
    return this.api.page<StaffPost>('/admin/community/posts', query);
  }

  post(id: string): Observable<StaffPost> {
    return this.api.get<StaffPost>(`/admin/community/posts/${id}`);
  }

  /** Its author reads the reason. Again with another reason changes the reason. */
  hidePost(id: string, reason: string): Observable<StaffPost> {
    return this.api.post<StaffPost>(`/admin/community/posts/${id}/hide`, { reason });
  }

  /** Whoever hid it. An open report case about it stays open. */
  unhidePost(id: string): Observable<StaffPost> {
    return this.api.post<StaffPost>(`/admin/community/posts/${id}/unhide`);
  }

  /** In the order of the site, the archived ones last; not paged. */
  groups(): Observable<InterestGroup[]> {
    return this.api.get<InterestGroup[]>('/admin/community/groups');
  }
}
