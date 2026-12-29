import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { Session } from '@core/auth/session';
import { STAFF_PASSWORD_MIN } from '@core/models/account';
import { AccountService } from '@core/services/account.service';
import { SayPipe } from '@shared/ui/pipes';
import { WaitNotice } from '@shared/ui/wait-notice';
import { Cooldown } from '@shared/utils/cooldown';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { linkToken } from '@shared/utils/link-token';
import { Message } from '@shared/utils/message';
import { AuthCard } from './auth-card';

/**
 * The page a password mail opens (`/reset-password#token=…`): a new password, then the sign-in.
 * Open to anyone, signed in or not. The address is written in the mails: do not rename it.
 */
@Component({
  selector: 'app-reset-password-page',
  imports: [FormsModule, RouterLink, TranslatePipe, AuthCard, WaitNotice, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-auth-card title="PASSWORD_RESET.RESET_TITLE">
      @switch (state()) {
        @case ('invalid') {
          <p class="text-sm" role="alert">{{ 'PASSWORD_RESET.LINK_INVALID' | translate }}</p>
          <a routerLink="/forgot-password" class="btn-primary mt-4 w-full">{{ 'PASSWORD_RESET.ASK_AGAIN' | translate }}</a>
        }
        @case ('done') {
          <p class="text-sm" role="status">{{ 'PASSWORD_RESET.DONE' | translate }}</p>
          <a routerLink="/login" class="btn-primary mt-4 w-full">{{ 'LOGIN.SUBMIT' | translate }}</a>
        }
        @case ('form') {
          <form class="space-y-4" (ngSubmit)="save()">
            <div>
              <label class="label" for="next">{{ 'PASSWORD.NEW' | translate }}</label>
              <input id="next" name="next" type="password" class="input" autocomplete="new-password" maxlength="72" required [(ngModel)]="next" />
              <p class="hint">{{ 'PASSWORD.RULE' | translate: { min } }}</p>
              @if (fieldError()) { <p class="field-error" role="alert">{{ fieldError() | say }}</p> }
            </div>
            <div>
              <label class="label" for="again">{{ 'PASSWORD.AGAIN' | translate }}</label>
              <input id="again" name="again" type="password" class="input" autocomplete="new-password" maxlength="72" required [(ngModel)]="again" />
              @if (again && again !== next) { <p class="field-error">{{ 'PASSWORD.MISMATCH' | translate }}</p> }
            </div>
            @if (error()) { <p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error() | translate }}</p> }
            <app-wait-notice [seconds]="cooldown.left()" />
            <button type="submit" class="btn-primary w-full" [disabled]="busy() || cooldown.left() > 0 || next.length < min || next !== again">
              {{ (busy() ? 'COMMON.SAVING' : 'PASSWORD.SUBMIT') | translate }}
            </button>
          </form>
        }
      }
    </app-auth-card>
  `,
})
export class ResetPasswordPage {
  private readonly account = inject(AccountService);
  private readonly session = inject(Session);
  private readonly access = inject(Access);

  protected readonly min = STAFF_PASSWORD_MIN;
  private readonly token = linkToken();
  private readonly outcome = signal<'invalid' | 'done' | null>(null);
  protected readonly state = computed(() => {
    const token = this.token();
    if (token === undefined) return 'reading';
    return this.outcome() ?? (token ? 'form' : 'invalid');
  });

  protected next = '';
  protected again = '';
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly fieldError = signal<Message>('');
  protected readonly cooldown = new Cooldown();

  constructor() {
    // A newer link opened in the same tab starts again.
    effect(() => {
      if (this.token()) this.outcome.set(null);
    });
  }

  protected save(): void {
    const token = this.token();
    if (!token || this.busy() || this.cooldown.left() > 0) return;
    this.busy.set(true);
    this.error.set('');
    this.fieldError.set('');
    this.account.resetPassword(token, this.next).subscribe({
      next: () => {
        // The reset opens no session. This browser may be signed in to another account, which
        // would hide the sign-in page: it is signed out first.
        const done = () => {
          this.access.clear();
          this.busy.set(false);
          this.next = this.again = '';
          this.outcome.set('done');
        };
        this.session.logout().subscribe({ next: done, error: done });
      },
      error: (e: unknown) => {
        this.busy.set(false);
        if (this.cooldown.startFrom(e)) return;
        const fields = fieldErrors(e);
        if (ApiError.from(e).code === 'AUTH_RESET_LINK_INVALID' || fields['token']) this.outcome.set('invalid');
        else if (fields['newPassword']) this.fieldError.set(fields['newPassword']);
        else this.error.set(errorKey(e));
      },
    });
  }
}
