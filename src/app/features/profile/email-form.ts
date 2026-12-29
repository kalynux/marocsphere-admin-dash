import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Session } from '@core/auth/session';
import { EmailChange } from '@core/models/account';
import { AccountService } from '@core/services/account.service';
import { SayPipe, WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { WaitNotice } from '@shared/ui/wait-notice';
import { Cooldown } from '@shared/utils/cooldown';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';

/**
 * The address of the account. A new one is confirmed with a link sent to it (`/change-email`);
 * until then the old one stays, and the change that waits can be sent again or cancelled.
 */
@Component({
  selector: 'app-email-form',
  imports: [FormsModule, TranslatePipe, StateView, WaitNotice, WhenPipe, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card max-w-md space-y-4">
      <p class="break-words text-sm">{{ 'EMAIL_CHANGE.CURRENT' | translate: { email: session.user()?.email } }}</p>
      @if (res.error()) {
        <app-state kind="error" [message]="loadError()" (retry)="res.reload()" />
      } @else if (waiting(); as w) {
        <div class="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900" role="status">
          <p class="break-words">{{ 'EMAIL_CHANGE.WAITING' | translate: { email: w.newEmail, at: (w.expiresAt | when) } }}</p>
          <button type="button" class="mt-1 font-semibold underline" [disabled]="busy()" (click)="cancel()">{{ 'EMAIL_CHANGE.CANCEL' | translate }}</button>
        </div>
      }
      <form class="space-y-4" (ngSubmit)="send()">
        <div>
          <label class="label" for="new-email">{{ 'EMAIL_CHANGE.NEW' | translate }}</label>
          <input id="new-email" name="new-email" type="email" class="input" maxlength="254" autocomplete="email" [(ngModel)]="newEmail" />
          <p class="hint">{{ 'EMAIL_CHANGE.HINT' | translate }}</p>
          @if (errors()['newEmail']; as m) { <p class="field-error" role="alert">{{ m | say }}</p> }
        </div>
        <div>
          <label class="label" for="email-password">{{ 'PASSWORD.CURRENT' | translate }}</label>
          <input id="email-password" name="email-password" type="password" class="input" maxlength="200" autocomplete="current-password" [(ngModel)]="password" />
          @if (errors()['currentPassword']; as m) { <p class="field-error" role="alert">{{ m | say }}</p> }
        </div>
        <app-wait-notice [seconds]="cooldown.left()" />
        <div class="flex justify-end">
          <button type="submit" class="btn-primary" [disabled]="busy() || cooldown.left() > 0 || !newEmail.trim() || !password">
            {{ (busy() ? 'PASSWORD_RESET.SENDING' : waiting() ? 'EMAIL_CHANGE.SEND_AGAIN' : 'EMAIL_CHANGE.SEND') | translate }}
          </button>
        </div>
      </form>
    </div>
  `,
})
export class EmailForm {
  protected readonly session = inject(Session);
  private readonly account = inject(AccountService);
  private readonly toasts = inject(Toasts);

  protected readonly res = rxResource({ stream: () => this.account.emailChange() });
  private readonly change = linkedSignal<EmailChange | null>(() => valueOf(this.res) ?? null);
  protected readonly waiting = computed(() => (this.change()?.newEmail ? this.change() : null));
  protected readonly loadError = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));

  protected newEmail = '';
  protected password = '';
  protected readonly busy = signal(false);
  protected readonly errors = signal<Record<string, Message>>({});
  protected readonly cooldown = new Cooldown();

  protected send(): void {
    if (this.busy() || this.cooldown.left() > 0 || !this.newEmail.trim() || !this.password) return;
    this.busy.set(true);
    this.errors.set({});
    this.account.askEmailChange(this.newEmail.trim(), this.password).subscribe({
      next: (change) => {
        this.busy.set(false);
        this.newEmail = this.password = '';
        this.change.set(change);
        this.toasts.success('EMAIL_CHANGE.SENT');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.password = '';
        if (this.cooldown.startFrom(e)) return;
        switch (ApiError.from(e).code) {
          case 'AUTH_WRONG_PASSWORD':
            return this.errors.set({ currentPassword: 'ERRORS.WRONG_PASSWORD' });
          case 'EMAIL_UNCHANGED':
            return this.errors.set({ newEmail: 'EMAIL_CHANGE.UNCHANGED' });
          case 'AUTH_EMAIL_TAKEN':
            return this.errors.set({ newEmail: 'ERRORS.EMAIL_TAKEN' });
          case 'VALIDATION_ERROR':
            return this.errors.set(fieldErrors(e));
          default:
            return this.toasts.error(errorKey(e));
        }
      },
    });
  }

  protected cancel(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.account.cancelEmailChange().subscribe({
      next: () => {
        this.busy.set(false);
        this.change.set(null);
        this.toasts.success('EMAIL_CHANGE.CANCELLED');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.toasts.error(errorKey(e));
      },
    });
  }
}
