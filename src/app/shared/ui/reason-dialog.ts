import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { Message } from '../utils/message';
import { SayPipe } from './pipes';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)';

/**
 * Asks for confirmation, and for a reason when the action needs one (rejecting or cancelling a
 * booking, hiding a product): `hint` says who reads it. Extra fields (an amount) come as content.
 * The keyboard stays inside while it is open; Escape goes back.
 */
@Component({
  selector: 'app-reason-dialog',
  imports: [FormsModule, TranslatePipe, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4" (click)="cancel.emit()" (keydown)="key($event)">
      <div #box class="card max-h-full w-full max-w-md overflow-y-auto outline-none" role="dialog" aria-modal="true" aria-labelledby="dialog-title" tabindex="-1" (click)="$event.stopPropagation()">
        <h2 id="dialog-title" class="text-lg font-semibold">{{ title() | translate }}</h2>
        @if (text()) {
          <p class="mt-2 text-sm text-muted-foreground">{{ text() | translate: params() }}</p>
        }
        <ng-content />
        @if (needsReason() || askReason()) {
          <label class="label mt-4" for="reason">{{ (needsReason() ? 'COMMON.REASON' : 'COMMON.REASON_OPTIONAL') | translate }}</label>
          <textarea id="reason" class="input min-h-24" maxlength="500" aria-describedby="reason-hint" [(ngModel)]="reason"></textarea>
          <p id="reason-hint" class="hint">{{ hint() | translate }}</p>
        }
        @if (error()) { <p class="field-error" role="alert">{{ error() | say }}</p> }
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
export class ReasonDialog implements AfterViewInit, OnDestroy {
  readonly title = input.required<string>();
  readonly text = input('');
  readonly params = input<Record<string, unknown>>({});
  readonly action = input.required<string>();
  readonly needsReason = input(false);
  /** Offers a reason field that may stay empty. */
  readonly askReason = input(false);
  /** Who reads the reason. */
  readonly hint = input('COMMON.REASON_HINT');
  /** Why the last try was refused; the dialog stays open and keeps what was typed. */
  readonly error = input<Message>('');
  /** False while the extra fields given as content are not valid. */
  readonly ready = input(true);
  readonly danger = input(false);
  readonly busy = input(false);
  readonly confirm = output<string>();
  readonly cancel = output<void>();
  protected readonly reason = signal('');

  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  /** What had the focus before, which gets it back. */
  private readonly before = document.activeElement;

  ngAfterViewInit(): void {
    const box = this.box().nativeElement;
    (box.querySelector<HTMLElement>('input, select, textarea') ?? box).focus();
  }

  ngOnDestroy(): void {
    if (this.before instanceof HTMLElement && this.before.isConnected) this.before.focus();
  }

  protected key(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.stopPropagation();
      this.cancel.emit();
      return;
    }
    if (event.key !== 'Tab') return;
    const inside = [...this.box().nativeElement.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const [first, last] = [inside[0], inside[inside.length - 1]];
    const at = document.activeElement;
    if (event.shiftKey && (at === first || at === this.box().nativeElement)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && at === last) {
      event.preventDefault();
      first?.focus();
    }
  }
}
