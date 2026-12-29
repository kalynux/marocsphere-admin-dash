import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { ReportCase, ReportCaseRow, ReportedMessage } from '../models/report';

const COUNT_POLL_MS = 60_000;

/**
 * What people reported (`REPORTS_VIEW`), and the decisions about it (`REPORTS_HANDLE`). Reading a
 * reported message or its conversation is written in the audit log at each call: never ask in a loop.
 */
@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly api = inject(Api);
  /** How many cases wait: the number on the menu entry. */
  readonly waiting = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  list(query: Query): Observable<Page<ReportCaseRow>> {
    return this.api.page<ReportCaseRow>('/admin/report-cases', query);
  }

  get(id: string): Observable<ReportCase> {
    return this.api.get<ReportCase>(`/admin/report-cases/${id}`);
  }

  messages(id: string, query: Query): Observable<ReportedMessage[]> {
    return this.api.get<ReportedMessage[]>(`/admin/report-cases/${id}/messages`, query);
  }

  /** Nothing is wrong. Only staff read the reason. */
  dismiss(id: string, reason: string): Observable<ReportCase> {
    return this.decide(id, 'dismiss', reason);
  }

  /** A product, an experience or a review. Its author reads the reason. */
  hide(id: string, reason: string): Observable<ReportCase> {
    return this.decide(id, 'hide', reason);
  }

  /** The account of the person who made the item. Only staff read the reason. */
  suspend(id: string, reason: string): Observable<ReportCase> {
    return this.decide(id, 'suspend', reason);
  }

  start(): void {
    if (this.timer) return;
    this.refresh();
    this.timer = setInterval(() => {
      if (document.visibilityState === 'visible') this.refresh();
    }, COUNT_POLL_MS);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.waiting.set(0);
  }

  refresh(): void {
    this.list({ open: true, limit: 1 }).subscribe({ next: (p) => this.waiting.set(p.meta.total), error: () => undefined });
  }

  private decide(id: string, action: string, reason: string): Observable<ReportCase> {
    return this.api.post<ReportCase>(`/admin/report-cases/${id}/${action}`, reason ? { reason } : {}).pipe(tap(() => this.refresh()));
  }
}
