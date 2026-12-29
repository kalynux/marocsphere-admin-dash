import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AccountService } from '@core/services/account.service';
import { WaitNotice } from '@shared/ui/wait-notice';
import { Cooldown } from '@shared/utils/cooldown';
import { errorKey } from '@shared/utils/errors';
import { AuthCard } from './auth-card';

/**
 * Asks for the link that sets a new password. The answer is the same with or without an account,
 * and the page never says which.
 */
@Component({
  selector: 'app-forgot-password-page',
  imports: [FormsModule, RouterLink, TranslatePipe, AuthCard, WaitNotice],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-auth-card title="PASSWORD_RESET.FORGOT_TITLE">
      @if (sent()) {
        <p class="text-sm" role="status">{{ 'PASSWORD_RESET.SENT' | translate }}</p>
        <p class="mt-2 text-sm text-muted-foreground">{{ 'PASSWORD_RESET.SPAM' | translate }}</p>
        <button type="button" class="btn-ghost mt-4 w-full" (click)="sent.set(false)">{{ 'PASSWORD_RESET.OTHER_ADDRESS' | translate }}</button>
      } @else {
        <form class="space-y-4" (ngSubmit)="send()">
          <p class="text-sm text-muted-foreground">{{ 'PASSWORD_RESET.FORGOT_TEXT' | translate }}</p>
          <div>
            <label class="label" for="email">{{ 'LOGIN.EMAIL' | translate }}</label>
            <input id="email" name="email" type="email" class="input" maxlength="254" autocomplete="username" required [(ngModel)]="email" />
          </div>
          @if (error()) { <p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error() | translate }}</p> }
          <app-wait-notice [seconds]="cooldown.left()" />
          @if (cooldown.left() > 0) { <p class="hint">{{ 'PASSWORD_RESET.SPAM' | translate }}</p> }
          <button type="submit" class="btn-primary w-full" [disabled]="busy() || cooldown.left() > 0 || !email.trim()">
            {{ (busy() ? 'PASSWORD_RESET.SENDING' : 'PASSWORD_RESET.SEND') | translate }}
          </button>
        </form>
      }
      <p class="mt-4 text-center text-sm"><a routerLink="/login" class="font-medium text-primary hover:underline">{{ 'PASSWORD_RESET.BACK' | translate }}</a></p>
    </app-auth-card>
  `,
})
export class ForgotPasswordPage {
  private readonly account = inject(AccountService);

  protected email = '';
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal('');
  protected readonly cooldown = new Cooldown();

  protected send(): void {
    // Only the newest link works: a double click must not send two.
    if (this.busy() || this.cooldown.left() > 0 || !this.email.trim()) return;
    this.busy.set(true);
    this.error.set('');
    this.account.askPasswordReset(this.email.trim()).subscribe({
      next: () => {
        this.busy.set(false);
        this.sent.set(true);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        if (!this.cooldown.startFrom(e)) this.error.set(errorKey(e, { VALIDATION_ERROR: 'PASSWORD_RESET.ERROR_EMAIL' }));
      },
    });
  }
}
