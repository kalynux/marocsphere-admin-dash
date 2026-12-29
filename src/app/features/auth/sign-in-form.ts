import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Access } from '@core/auth/access';
import { Session } from '@core/auth/session';
import { Account } from '@core/models/account';
import { WaitNotice } from '@shared/ui/wait-notice';
import { Cooldown } from '@shared/utils/cooldown';
import { errorKey } from '@shared/utils/errors';

/** Email and password; the page that shows it decides what comes next. */
@Component({
  selector: 'app-sign-in-form',
  imports: [FormsModule, RouterLink, TranslatePipe, WaitNotice],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="space-y-4" (ngSubmit)="submit()">
      <div>
        <label class="label" for="email">{{ 'LOGIN.EMAIL' | translate }}</label>
        <input id="email" name="email" type="email" class="input" autocomplete="username" required [ngModel]="email()" (ngModelChange)="setEmail($event)" />
      </div>
      <div>
        <label class="label" for="password">{{ 'LOGIN.PASSWORD' | translate }}</label>
        <input id="password" name="password" type="password" class="input" autocomplete="current-password" required [(ngModel)]="password" />
      </div>
      @if (error()) {
        <p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error() | translate }}</p>
      }
      <app-wait-notice [seconds]="cooldown.left()" />
      <button type="submit" class="btn-primary w-full" [disabled]="busy() || cooldown.left() > 0 || !email().trim() || !password()">
        {{ (busy() ? 'LOGIN.SIGNING_IN' : 'LOGIN.SUBMIT') | translate }}
      </button>
      <p class="text-center text-sm"><a routerLink="/forgot-password" class="font-medium text-primary hover:underline">{{ 'LOGIN.FORGOT' | translate }}</a></p>
    </form>
  `,
})
export class SignInForm {
  private readonly session = inject(Session);
  private readonly access = inject(Access);

  readonly signedIn = output<Account>();

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly cooldown = new Cooldown();

  protected setEmail(email: string): void {
    this.email.set(email);
    // The wait after wrong passwords is for one email: another one may be tried at once.
    this.cooldown.clear();
  }

  protected submit(): void {
    if (this.busy() || this.cooldown.left() > 0) return;
    this.busy.set(true);
    this.error.set('');
    this.session.login(this.email().trim(), this.password()).subscribe({
      next: (user) => {
        this.access.clear();
        this.signedIn.emit(user);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        if (this.cooldown.startFrom(e)) return;
        this.error.set(
          errorKey(e, {
            AUTH_INVALID_CREDENTIALS: 'LOGIN.ERROR_CREDENTIALS',
            AUTH_ACCOUNT_SUSPENDED: 'LOGIN.ERROR_SUSPENDED',
            AUTH_ROLE_NO_DASHBOARD: 'LOGIN.ERROR_NO_DASHBOARD',
            VALIDATION_ERROR: 'LOGIN.ERROR_CREDENTIALS',
          }),
        );
      },
    });
  }
}
