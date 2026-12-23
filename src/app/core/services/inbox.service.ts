import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { InboxView, Message, SupportConversation } from '../models/admin';

const QUEUE_POLL_MS = 60_000;

/**
 * The support inbox (`/api/support/conversations`), the SUPPORT role's own work. A request in
 * the queue notifies nobody (agents watch the queue), so the menu shows its size, asked every
 * minute while the page is visible.
 */
@Injectable({ providedIn: 'root' })
export class InboxService {
  private readonly api = inject(Api);
  readonly waiting = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  list(view: InboxView, query: Query = {}): Observable<Page<SupportConversation>> {
    return this.api.page<SupportConversation>('/support/conversations', { ...query, view });
  }

  conversation(id: string): Observable<SupportConversation> {
    return this.api.get<SupportConversation>(`/support/conversations/${id}`);
  }

  messages(id: string, query: Query): Observable<Message[]> {
    return this.api.get<Message[]>(`/support/conversations/${id}/messages`, query);
  }

  /** Answering takes the conversation when nobody has it. */
  send(id: string, body: string): Observable<Message> {
    return this.api.post<Message>(`/support/conversations/${id}/messages`, { body });
  }

  close(id: string): Observable<SupportConversation> {
    return this.api.post<SupportConversation>(`/support/conversations/${id}/close`);
  }

  start(): void {
    if (this.timer) return;
    this.refresh();
    this.timer = setInterval(() => {
      if (document.visibilityState === 'visible') this.refresh();
    }, QUEUE_POLL_MS);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.waiting.set(0);
  }

  refresh(): void {
    this.list('QUEUE', { limit: 1 }).subscribe({ next: (p) => this.waiting.set(p.meta.total), error: () => undefined });
  }
}
