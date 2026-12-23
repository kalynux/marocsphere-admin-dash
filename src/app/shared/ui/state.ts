import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/** Loading, failure with a retry, and "nothing here yet" for a list or a page. */
@Component({
  selector: 'app-state',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (kind()) {
      @case ('loading') {
        <div class="flex justify-center py-12" role="status">
          <span class="h-8 w-8 animate-spin rounded-full border-4 border-muted border-t-primary"></span>
          <span class="sr-only">{{ 'COMMON.LOADING' | translate }}</span>
        </div>
      }
      @case ('error') {
        <div class="card py-10 text-center">
          <p class="text-sm text-muted-foreground">{{ (message() || 'ERRORS.GENERIC') | translate }}</p>
          <button type="button" class="btn-ghost mt-3" (click)="retry.emit()">{{ 'COMMON.RETRY' | translate }}</button>
        </div>
      }
      @case ('empty') {
        <div class="card py-10 text-center text-sm text-muted-foreground">{{ message() | translate }}</div>
      }
    }
  `,
})
export class StateView {
  readonly kind = input.required<'loading' | 'error' | 'empty'>();
  readonly message = input('');
  readonly retry = output<void>();
}
