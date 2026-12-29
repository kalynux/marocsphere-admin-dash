import { Signal, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';

/** The token of a mail's link, from the part after the `#` (`token=…`); `''` without one. */
export function tokenIn(fragment: string | null | undefined): string {
  return /(?:^|&)token=([^&]*)/.exec(fragment ?? '')?.[1] ?? '';
}

/**
 * The token of the link that opened this page, kept in the memory of the page only and taken out
 * of the address bar once read. `undefined` until it is read. Call in an injection context.
 */
export function linkToken(): Signal<string | undefined> {
  const fragment = toSignal(inject(ActivatedRoute).fragment);
  const token = signal<string | undefined>(undefined);
  effect(() => {
    const found = tokenIn(fragment());
    untracked(() => {
      // A second link opened in the same tab replaces the first; no link keeps what is there.
      if (found || token() === undefined) token.set(found);
    });
    if (found) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  });
  return token.asReadonly();
}
