import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Icon } from './icon';

/** "Filtered by …" above a list opened from another page, with a way to drop the filter. */
@Component({
  selector: 'app-filter-chip',
  imports: [TranslatePipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="inline-flex items-center gap-2 rounded-full bg-sky-50 px-3 py-1 text-sm text-sky-900">
      {{ label() | translate }} <span class="font-mono text-xs">{{ value() }}</span>
      <button type="button" class="rounded-full p-0.5 hover:bg-sky-100" (click)="clear.emit()" [attr.aria-label]="'COMMON.CLEAR_FILTER' | translate">
        <app-icon name="close" [size]="14" />
      </button>
    </span>
  `,
})
export class FilterChip {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly clear = output<void>();
}
