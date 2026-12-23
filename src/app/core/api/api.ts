import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { API_ORIGIN } from './api-origin';
import { ApiError } from './api-error';

/** `meta` of a paginated list. */
export interface PageMeta {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface Page<T> {
  items: T[];
  meta: PageMeta;
}

interface Envelope<T> {
  success: true;
  data: T;
  meta?: PageMeta;
  message?: string;
}

/** Query parameters: `null`, `undefined` and `''` are left out. */
export type Query = Record<string, string | number | boolean | null | undefined>;

/**
 * The one way the app talks to marocsphere-api. Unwraps the `{ success, data, meta }` envelope
 * and turns every failure into an {@link ApiError}. Paths start after `/api`
 * (`api.get('/public/products')`). The credentials interceptor sends the session cookie.
 */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);
  private readonly origin = inject(API_ORIGIN);

  url(path: string): string {
    return `${this.origin}/api${path}`;
  }

  get<T>(path: string, query?: Query): Observable<T> {
    return this.unwrap(this.http.get<Envelope<T>>(this.url(path), { params: params(query) }));
  }

  page<T>(path: string, query?: Query): Observable<Page<T>> {
    return this.http.get<Envelope<T[]>>(this.url(path), { params: params(query) }).pipe(
      map((body) => ({
        items: body.data ?? [],
        meta: body.meta ?? { total: body.data?.length ?? 0, page: 1, limit: body.data?.length ?? 0, pages: 1 },
      })),
      catchError((e) => throwError(() => ApiError.from(e))),
    );
  }

  post<T>(path: string, body: unknown = {}): Observable<T> {
    return this.unwrap(this.http.post<Envelope<T>>(this.url(path), body));
  }

  put<T>(path: string, body: unknown = {}): Observable<T> {
    return this.unwrap(this.http.put<Envelope<T>>(this.url(path), body));
  }

  patch<T>(path: string, body: unknown = {}): Observable<T> {
    return this.unwrap(this.http.patch<Envelope<T>>(this.url(path), body));
  }

  delete<T = null>(path: string): Observable<T> {
    return this.unwrap(this.http.delete<Envelope<T>>(this.url(path)));
  }

  /** A binary answer (a shipping label PDF, for instance). */
  blob(path: string): Observable<Blob> {
    return this.http
      .get(this.url(path), { responseType: 'blob' })
      .pipe(catchError((e) => throwError(() => ApiError.from(e))));
  }

  private unwrap<T>(request: Observable<Envelope<T>>): Observable<T> {
    return request.pipe(
      map((body) => body.data),
      catchError((e) => throwError(() => ApiError.from(e))),
    );
  }
}

function params(query?: Query): HttpParams {
  let p = new HttpParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === null || value === undefined || value === '') continue;
    p = p.set(key, String(value));
  }
  return p;
}
