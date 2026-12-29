import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Access } from '@core/auth/access';
import { Session } from '@core/auth/session';
import { AccountForm } from './account-form';
import { EmailForm } from './email-form';
import { EmailPreferencesForm } from './email-preferences-form';
import { PasswordForm } from './password-form';

/** My identity, my password, and what my role and matrix let me do. */
@Component({
  selector: 'app-profile-page',
  imports: [TranslatePipe, AccountForm, EmailForm, EmailPreferencesForm, PasswordForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'PROFILE.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'ROLES.' + (session.role() ?? 'ADMIN') | translate }} · {{ session.user()?.email }}</p>

    <h2 class="section-title mt-8">{{ 'PROFILE.IDENTITY' | translate }}</h2>
    <div class="mt-3"><app-account-form /></div>

    <h2 class="section-title mt-8">{{ 'PROFILE.EMAIL' | translate }}</h2>
    <div class="mt-3"><app-email-form /></div>

    <h2 class="section-title mt-8">{{ 'EMAIL_PREFERENCES.TITLE' | translate }}</h2>
    <div class="mt-3"><app-email-preferences-form /></div>

    <h2 class="section-title mt-8">{{ 'PROFILE.PASSWORD' | translate }}</h2>
    <div class="mt-3"><app-password-form /></div>

    <h2 class="section-title mt-8">{{ 'PROFILE.PERMISSIONS' | translate }}</h2>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'PROFILE.PERMISSIONS_HINT' | translate }}</p>
    <div class="card mt-3">
      @if (!permissions().length) {
        <p class="text-sm text-muted-foreground">{{ 'PROFILE.NO_PERMISSIONS' | translate }}</p>
      } @else {
        <ul class="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          @for (p of permissions(); track p) {
            <li>{{ 'PERMISSION.' + p | translate }} <span class="font-mono text-xs text-muted-foreground">{{ p }}</span></li>
          }
        </ul>
      }
      @if (session.role() === 'SUPPORT') {
        <p class="mt-3 text-sm text-muted-foreground">{{ 'PROFILE.SUPPORT_INBOX' | translate }}</p>
      }
    </div>
  `,
})
export class ProfilePage {
  protected readonly session = inject(Session);
  private readonly access = inject(Access);
  protected readonly permissions = computed(() => [...this.access.permissions()].sort());
}
