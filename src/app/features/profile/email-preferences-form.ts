import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { EmailPreferences } from '@core/models/account';
import { AccountService } from '@core/services/account.service';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { valueOf } from '@shared/utils/resource';

/**
 * Which emails I receive. Staff never get a review, so only the messages have a switch here; the
 * other value is sent back as it was read. Saved as soon as it is changed.
 */
@Component({
  selector: 'app-email-preferences-form',
  imports: [TranslatePipe, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (saved(); as p) {
      <div class="card max-w-md">
        <label class="flex items-start gap-3 text-sm">
          <input id="mail-messages" type="checkbox" class="mt-1" [checked]="p.messages" [disabled]="busy()" (change)="set($any($event.target))" />
          <span>
            <span class="font-medium">{{ 'EMAIL_PREFERENCES.MESSAGES' | translate }}</span>
            <span class="mt-0.5 block text-muted-foreground">{{ 'EMAIL_PREFERENCES.MESSAGES_HINT' | translate }}</span>
          </span>
        </label>
        <p class="hint mt-3">{{ 'EMAIL_PREFERENCES.ALWAYS' | translate }}</p>
      </div>
    } @else if (res.error()) {
      <app-state kind="error" [message]="error()" (retry)="res.reload()" />
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class EmailPreferencesForm {
  private readonly account = inject(AccountService);
  private readonly toasts = inject(Toasts);

  protected readonly res = rxResource({ stream: () => this.account.emailPreferences() });
  protected readonly saved = linkedSignal<EmailPreferences | null>(() => valueOf(this.res) ?? null);
  protected readonly error = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));
  protected readonly busy = signal(false);

  protected set(box: HTMLInputElement): void {
    const before = this.saved();
    if (!before || this.busy()) return;
    this.busy.set(true);
    this.account.saveEmailPreferences({ ...before, messages: box.checked }).subscribe({
      next: (p) => {
        this.busy.set(false);
        this.saved.set(p);
        this.toasts.success('COMMON.SAVED');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        // The box moved by itself: put it back to what is saved.
        box.checked = before.messages;
        this.toasts.error(errorKey(e));
      },
    });
  }
}
