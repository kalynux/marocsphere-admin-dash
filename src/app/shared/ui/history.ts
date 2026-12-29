import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { StatusChange } from '@core/models/admin';
import { ReasonPipe, WhenPipe } from './pipes';

/** A booking's or an order's status changes, newest first: when, who (by role) and why. */
@Component({
  selector: 'app-history',
  imports: [TranslatePipe, ReasonPipe, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="section-title">{{ 'HISTORY.TITLE' | translate }}</h2>
    @if (!changes().length) {
      <p class="mt-2 text-sm text-muted-foreground">{{ 'HISTORY.EMPTY' | translate }}</p>
    } @else {
      <ol class="mt-3 space-y-3 border-s border-border ps-4">
        @for (c of changes(); track $index) {
          <li class="text-sm">
            <p class="font-medium">{{ prefix() + c.to | translate }}</p>
            <p class="text-xs text-muted-foreground">{{ c.at | when }} · {{ 'BY_ROLE.' + c.byRole | translate }}</p>
            @if (c.reason) { <p class="mt-1 text-muted-foreground">“{{ c.reason | reason }}”</p> }
          </li>
        }
      </ol>
    }
  `,
})
export class History {
  readonly items = input<StatusChange[] | null>(null);
  /** The translation family of the statuses: `BOOKING_STATUS.` or `ORDER_STATUS.`. */
  readonly prefix = input.required<string>();
  protected readonly changes = computed(() => [...(this.items() ?? [])].reverse());
}
