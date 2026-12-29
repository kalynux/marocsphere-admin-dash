import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { WaitPipe } from './pipes';

/** "Too many tries, try again in 4 minutes", while a `Cooldown` runs. */
@Component({
  selector: 'app-wait-notice',
  imports: [TranslatePipe, WaitPipe],
  host: { class: 'block empty:hidden' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (seconds() > 0) {<p class="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900" role="alert">{{ 'ERRORS.RATE_LIMITED_WAIT' | translate: { wait: (seconds() | wait) } }}</p>}`,
})
export class WaitNotice {
  readonly seconds = input.required<number>();
}
