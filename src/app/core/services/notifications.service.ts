import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { AppNotification } from '../models/account';

const POLL_MS = 60_000;

/**
 * My notifications (`/api/account/notifications`). Among staff only a support agent receives some
 * (someone wrote again in a conversation they hold), so only they have the bell. There is no push:
 * the count is asked every minute while the page is visible.
 */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly api = inject(Api);
  readonly unread = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  list(query: Query): Observable<Page<AppNotification>> {
    return this.api.page<AppNotification>('/account/notifications', query);
  }

  markRead(id: string): Observable<AppNotification> {
    return this.api.patch<AppNotification>(`/account/notifications/${id}/read`).pipe(tap(() => this.refresh()));
  }

  markAllRead(): Observable<{ updated: number }> {
    return this.api.patch<{ updated: number }>('/account/notifications/read-all').pipe(tap(() => this.unread.set(0)));
  }

  remove(id: string): Observable<null> {
    return this.api.delete(`/account/notifications/${id}`).pipe(tap(() => this.refresh()));
  }

  start(): void {
    if (this.timer) return;
    this.refresh();
    this.timer = setInterval(() => {
      if (document.visibilityState === 'visible') this.refresh();
    }, POLL_MS);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.unread.set(0);
  }

  private refresh(): void {
    this.api.get<{ count: number }>('/account/notifications/unread-count').subscribe({ next: (r) => this.unread.set(r.count), error: () => undefined });
  }
}
