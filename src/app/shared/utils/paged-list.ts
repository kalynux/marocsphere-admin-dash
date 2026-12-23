import { signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { Page, PageMeta, Query } from '@core/api/api';
import { errorKey } from './errors';

/**
 * A list the API pages: the current page, its meta, loading and failure. `query` is asked again
 * on every load, so filters held in signals apply. The previous request is dropped when a new
 * one starts (a fast click through the filters never shows an older answer).
 */
export class PagedList<T> {
  readonly items = signal<T[]>([]);
  readonly meta = signal<PageMeta | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  private running: Subscription | null = null;

  constructor(
    private readonly fetch: (query: Query) => Observable<Page<T>>,
    private readonly query: () => Query = () => ({}),
    private readonly limit = 20,
  ) {}

  load(page = 1): void {
    this.running?.unsubscribe();
    this.loading.set(true);
    this.error.set('');
    this.running = this.fetch({ ...this.query(), page, limit: this.limit }).subscribe({
      next: (p) => {
        this.items.set(p.items);
        this.meta.set(p.meta);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.error.set(errorKey(e));
        this.loading.set(false);
      },
    });
  }

  reload(): void {
    this.load(this.meta()?.page ?? 1);
  }

  /** Puts a changed item in place without reloading. */
  replace(item: T, same: (a: T, b: T) => boolean): void {
    this.items.update((list) => list.map((x) => (same(x, item) ? item : x)));
  }
}
