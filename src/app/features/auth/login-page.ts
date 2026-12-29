import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { elsewhere } from '@core/auth/guards';
import { isStaff } from '@core/auth/session';
import { Account } from '@core/models/account';
import { AuthCard } from './auth-card';
import { SignInForm } from './sign-in-form';

@Component({
  selector: 'app-login-page',
  imports: [AuthCard, SignInForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-auth-card title="LOGIN.TITLE" subtitle="LOGIN.SUBTITLE">
      <app-sign-in-form (signedIn)="enter($event)" />
    </app-auth-card>
  `,
})
export class LoginPage {
  private readonly router = inject(Router);

  /** Where to go after signing in (`?next=`), set by the guard. */
  readonly next = input<string>();

  protected enter(user: Account): void {
    if (!isStaff(user.role)) {
      window.location.assign(elsewhere(user.role));
      return;
    }
    const next = this.next();
    // Only a path of this app: never an address someone put in the link.
    void this.router.navigateByUrl(next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
  }
}
