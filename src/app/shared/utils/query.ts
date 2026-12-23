import { Router } from '@angular/router';

/**
 * Changes some of the list filters kept in the address (`''` removes one), leaving the others.
 * The page reads them as inputs, so a reload or a shared link shows the same list.
 */
export function setQuery(router: Router, change: Record<string, string | number | null | undefined>): void {
  const queryParams = Object.fromEntries(Object.entries(change).map(([k, v]) => [k, v === '' || v === undefined ? null : v]));
  void router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl: true });
}
