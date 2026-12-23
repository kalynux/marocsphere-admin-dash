import { HttpErrorResponse } from '@angular/common/http';
import { Observable, of, Subject, throwError } from 'rxjs';
import { Page, Query } from '@core/api/api';
import { PagedList } from './paged-list';

const page = (items: string[], p = 1): Page<string> => ({ items, meta: { total: items.length, page: p, limit: 20, pages: 1 } });

describe('PagedList', () => {
  it('loads a page with the current query', () => {
    const asked: Query[] = [];
    let status = 'PENDING';
    const list = new PagedList<string>(
      (q) => {
        asked.push(q);
        return of(page(['a', 'b'], q['page'] as number));
      },
      () => ({ status }),
      10,
    );
    list.load(2);
    expect(asked[0]).toEqual({ status: 'PENDING', page: 2, limit: 10 });
    expect(list.items()).toEqual(['a', 'b']);
    expect(list.loading()).toBe(false);

    status = 'CONFIRMED';
    list.reload();
    expect(asked[1]).toEqual({ status: 'CONFIRMED', page: 2, limit: 10 });
  });

  it('drops an older answer when a new load starts', () => {
    const first = new Subject<Page<string>>();
    const calls: Observable<Page<string>>[] = [first, of(page(['new']))];
    const list = new PagedList<string>(() => calls.shift()!);
    list.load();
    list.load();
    first.next(page(['old']));
    expect(list.items()).toEqual(['new']);
  });

  it('keeps the error key of a failure', () => {
    const list = new PagedList<string>(() => throwError(() => new HttpErrorResponse({ status: 0 })));
    list.load();
    expect(list.error()).toBe('ERRORS.NETWORK');
    expect(list.loading()).toBe(false);
  });

  it('replaces an item in place', () => {
    const list = new PagedList<{ id: number; v: string }>(() => of({ items: [{ id: 1, v: 'a' }, { id: 2, v: 'b' }], meta: { total: 2, page: 1, limit: 20, pages: 1 } }));
    list.load();
    list.replace({ id: 2, v: 'B' }, (a, b) => a.id === b.id);
    expect(list.items().map((x) => x.v)).toEqual(['a', 'B']);
  });
});
