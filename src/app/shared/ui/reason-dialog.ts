import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';

/**
 * Asks for confirmation, and for a reason when the action needs one (rejecting or cancelling a
 * booking, cancelling an order): the person concerned may read it. Extra fields (an amount) come
 * as content.
 */
@Component({
  selector: 'app-reason-dialog',
  imports: [FormsModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4" (click)="cancel.emit()">
      <div class="card w-full max-w-md" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
        <h2 class="text-lg font-semibold">{{ title() | translate }}</h2>
        @if (text()) {
          <p class="mt-2 text-sm text-muted-foreground">{{ text() | translate: params() }}</p>
        }
        <ng-content />
        @if (needsReason() || askReason()) {
          <label class="label mt-4" for="reason">{{ (needsReason() ? 'COMMON.REASON' : 'COMMON.REASON_OPTIONAL') | translate }}</label>
          <textarea id="reason" class="input min-h-24" maxlength="500" [(ngModel)]="reason" [placeholder]="'COMMON.REASON_HINT' | translate"></textarea>
        }
        <div class="mt-5 flex justify-end gap-2">
          <button type="button" class="btn-ghost" (click)="cancel.emit()">{{ 'COMMON.BACK' | translate }}</button>
          <button
            type="button"
            [class]="danger() ? 'btn-danger' : 'btn-primary'"
            [disabled]="busy() || !ready() || (needsReason() && !reason().trim())"
            (click)="confirm.emit(reason().trim())"
          >
            {{ action() | translate }}
          </button>
        </div>
      </div>
    </div>
  `,
})
export class ReasonDialog {
  readonly title = input.required<string>();
  readonly text = input('');
  readonly params = input<Record<string, unknown>>({});
  readonly action = input.required<string>();
  readonly needsReason = input(false);
  /** Offers a reason field that may stay empty. */
  readonly askReason = input(false);
  /** False while the extra fields given as content are not valid. */
  readonly ready = input(true);
  readonly danger = input(false);
  readonly busy = input(false);
  readonly confirm = output<string>();
  readonly cancel = output<void>();
  protected readonly reason = signal('');
}
