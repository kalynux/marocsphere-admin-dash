import { Injectable, computed, inject, signal } from '@angular/core';
import { Api } from '../api/api';
import { TODO_PLACES, Todo } from '../models/todo';
import { errorKey } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';

const POLL_MS = 120_000;

/** What waits for this member: the first thing on the dashboard, and the numbers of the menu. */
@Injectable({ providedIn: 'root' })
export class TodoService {
  private readonly api = inject(Api);
  private timer: ReturnType<typeof setInterval> | null = null;

  readonly todo = signal<Todo | null>(null);
  readonly error = signal<Message>('');
  /** By menu entry, `/accounts/guides` under `/accounts`. */
  readonly byPath = computed(() => {
    const waiting: Record<string, number> = {};
    for (const { kind, count } of this.todo()?.items ?? []) {
      // A kind this version does not know yet.
      const path = TODO_PLACES[kind]?.path.replace(/^(\/[^/]+).*/, '$1');
      if (path) waiting[path] = (waiting[path] ?? 0) + count;
    }
    return waiting;
  });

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
    this.todo.set(null);
  }

  refresh(): void {
    this.api.get<Todo>('/admin/stats/todo').subscribe({
      next: (todo) => {
        this.todo.set(todo);
        this.error.set('');
      },
      error: (e: unknown) => this.error.set(errorKey(e)),
    });
  }
}
