import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Session } from '@core/auth/session';
import { AccountService } from '@core/services/account.service';
import { WaitNotice } from '@shared/ui/wait-notice';
import { Cooldown } from '@shared/utils/cooldown';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { linkToken } from '@shared/utils/link-token';
import { AuthCard } from './auth-card';
import { SignInForm } from './sign-in-form';

/**
 * The page the mail to a new address opens (`/change-email#token=…`). The change is made by the
 * account that asked for it, signed in, and only on a click. Signed out, the person signs in here
 * and the token stays in the memory of the page. The address is written in the mails: do not
 * rename it.
 */
@Component({
  selector: 'app-change-email-page',
  imports: [RouterLink, TranslatePipe, AuthCard, SignInForm, WaitNotice],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-auth-card title="EMAIL_CHANGE.PAGE_TITLE">
      @switch (state()) {
        @case ('loading') { <p class="text-center text-sm text-muted-foreground" role="status">{{ 'COMMON.LOADING' | translate }}</p> }
        @case ('signed-out') {
          <p class="mb-4 text-sm">{{ 'EMAIL_CHANGE.SIGN_IN_FIRST' | translate }}</p>
          <app-sign-in-form />
        }
        @case ('ready') {
          <p class="break-words text-sm">{{ 'EMAIL_CHANGE.READY' | translate: { email: session.user()?.email } }}</p>
          @if (error()) { <p class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error() | translate }}</p> }
          <app-wait-notice class="mt-3" [seconds]="cooldown.left()" />
          <button type="button" class="btn-primary mt-4 w-full" [disabled]="busy() || cooldown.left() > 0" (click)="confirm()">
            {{ (busy() ? 'EMAIL_CHANGE.CONFIRMING' : 'EMAIL_CHANGE.CONFIRM') | translate }}
          </button>
        }
        @case ('done') {
          <p class="break-words text-sm" role="status">{{ 'EMAIL_CHANGE.DONE' | translate: { email: session.user()?.email } }}</p>
          <a routerLink="/" class="btn-primary mt-4 w-full">{{ 'EMAIL_CHANGE.CONTINUE' | translate }}</a>
        }
        @case ('invalid') {
          <p class="text-sm" role="alert">{{ 'EMAIL_CHANGE.LINK_INVALID' | translate }}</p>
          @if (session.user(); as u) { <p class="mt-2 break-words text-sm text-muted-foreground">{{ 'EMAIL_CHANGE.CURRENT' | translate: { email: u.email } }}</p> }
          <a routerLink="/profile" class="btn-primary mt-4 w-full">{{ 'EMAIL_CHANGE.TO_PROFILE' | translate }}</a>
        }
        @case ('taken') {
          <p class="text-sm" role="alert">{{ 'EMAIL_CHANGE.TAKEN_SINCE' | translate }}</p>
          <a routerLink="/profile" class="btn-primary mt-4 w-full">{{ 'EMAIL_CHANGE.TO_PROFILE' | translate }}</a>
        }
      }
    </app-auth-card>
  `,
})
export class ChangeEmailPage {
  protected readonly session = inject(Session);
  private readonly account = inject(AccountService);

  private readonly token = linkToken();
  private readonly outcome = signal<'done' | 'invalid' | 'taken' | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly cooldown = new Cooldown();

  protected readonly state = computed(() => {
    const token = this.token();
    if (token === undefined) return 'loading';
    const outcome = this.outcome();
    if (outcome) return outcome;
    if (!token) return 'invalid';
    const status = this.session.status();
    return status === 'unknown' ? 'loading' : status === 'signed-out' ? 'signed-out' : 'ready';
  });

  constructor() {
    void this.session.ready();
    // A newer link opened in the same tab starts again.
    effect(() => {
      if (this.token()) this.outcome.set(null);
    });
  }

  protected confirm(): void {
    const token = this.token();
    const before = this.session.user()?.email;
    if (!token || this.busy() || this.cooldown.left() > 0) return;
    this.busy.set(true);
    this.error.set('');
    this.account.confirmEmailChange(token).subscribe({
      next: () => {
        this.busy.set(false);
        this.outcome.set('done');
      },
      error: (e: unknown) => {
        const error = ApiError.from(e);
        if (error.code === 'AUTH_EMAIL_LINK_INVALID' || fieldErrors(e)['token']) {
          // The link may have done its work already (another tab): the account then has a new address.
          void this.session.reload().then((user) => {
            this.busy.set(false);
            if (user) this.outcome.set(user.email !== before ? 'done' : 'invalid');
          });
          return;
        }
        this.busy.set(false);
        if (this.cooldown.startFrom(e)) return;
        if (error.code === 'AUTH_EMAIL_TAKEN') this.outcome.set('taken');
        // Signed out meanwhile: the page shows the sign-in, and the link still works.
        else if (!error.isUnauthorized) this.error.set(errorKey(e));
      },
    });
  }
}
