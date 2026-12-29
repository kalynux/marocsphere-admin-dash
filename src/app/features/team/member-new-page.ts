import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable, map } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { createPermission } from '@core/auth/staff-rules';
import { STAFF_PASSWORD_MIN, STAFF_ROLES, StaffRole } from '@core/models/account';
import { StaffService } from '@core/services/staff.service';
import { Icon } from '@shared/ui/icon';
import { SayPipe } from '@shared/ui/pipes';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { textOrNull } from '@shared/utils/format';
import { Message } from '@shared/utils/message';


/**
 * A new staff member, of a role the creator may create. A support agent is created with their
 * profile at `/api/admin/support-agents`; the others at `/api/admin/staff`.
 */
@Component({
  selector: 'app-member-new-page',
  imports: [FormsModule, RouterLink, TranslatePipe, Icon, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/team" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'TEAM.TITLE' | translate }}</a>
    <h1 class="page-title mt-2">{{ 'TEAM.NEW' | translate }}</h1>

    <form class="mt-6 space-y-6" (ngSubmit)="save()">
      <section class="card space-y-4">
        <div>
          <label class="label" for="role">{{ 'TEAM.COL_ROLE' | translate }}</label>
          <select id="role" name="role" class="input max-w-xs" [ngModel]="role()" (ngModelChange)="role.set($event)">
            @for (r of roles(); track r) { <option [value]="r">{{ 'ROLES.' + r | translate }}</option> }
          </select>
          <p class="hint">{{ 'ROLE_HINT.' + role() | translate }}</p>
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="label" for="email">{{ 'ACCOUNT.EMAIL' | translate }}</label>
            <input id="email" name="email" type="email" class="input" maxlength="254" autocomplete="off" required [(ngModel)]="form.email" />
            @if (taken()) { <p class="field-error">{{ 'ERRORS.EMAIL_TAKEN' | translate }}</p> }
            @if (err('email')) { <p class="field-error">{{ err('email') | say }}</p> }
          </div>
          <div>
            <label class="label" for="password">{{ 'ACCOUNT.FIRST_PASSWORD' | translate }}</label>
            <input id="password" name="password" type="password" class="input" maxlength="72" autocomplete="new-password" required [(ngModel)]="form.password" />
            <p class="hint">{{ 'TEAM.PASSWORD_HINT' | translate: { min: minPassword } }}</p>
            @if (err('password')) { <p class="field-error">{{ err('password') | say }}</p> }
          </div>
          <div>
            <label class="label" for="first">{{ 'ACCOUNT.FIRST_NAME' | translate }}</label>
            <input id="first" name="first" class="input" maxlength="80" required [(ngModel)]="form.firstName" />
            @if (err('firstName')) { <p class="field-error">{{ err('firstName') | say }}</p> }
          </div>
          <div>
            <label class="label" for="last">{{ 'ACCOUNT.LAST_NAME' | translate }}</label>
            <input id="last" name="last" class="input" maxlength="80" required [(ngModel)]="form.lastName" />
            @if (err('lastName')) { <p class="field-error">{{ err('lastName') | say }}</p> }
          </div>
          <div>
            <label class="label" for="phone">{{ 'ACCOUNT.PHONE' | translate }}</label>
            <input id="phone" name="phone" type="tel" class="input" maxlength="30" [(ngModel)]="form.phone" />
            @if (err('phone')) { <p class="field-error">{{ err('phone') | say }}</p> }
          </div>
          <div>
            <label class="label" for="lang">{{ 'ACCOUNT.LANGUAGE' | translate }}</label>
            <select id="lang" name="lang" class="input" [(ngModel)]="form.preferredLanguage">
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </div>
          @if (role() === 'SUPPORT') {
            <div>
              <label class="label" for="spec">{{ 'TEAM.SPECIALTY' | translate }}</label>
              <input id="spec" name="spec" class="input" maxlength="120" [(ngModel)]="form.specialty" />
            </div>
            <div>
              <label class="label" for="area">{{ 'ACCOUNT.COVERAGE' | translate }}</label>
              <input id="area" name="area" class="input" maxlength="120" [(ngModel)]="form.coverageArea" />
            </div>
          }
        </div>
        <p class="hint">{{ 'TEAM.SHARE_PASSWORD' | translate }}</p>
      </section>
      <div class="flex justify-end gap-2">
        <a class="btn-ghost" routerLink="/team">{{ 'COMMON.CANCEL' | translate }}</a>
        <button type="submit" class="btn-primary" [disabled]="saving() || !valid()">{{ (saving() ? 'COMMON.SAVING' : 'ACCOUNT.CREATE') | translate }}</button>
      </div>
    </form>
  `,
})
export class MemberNewPage {
  private readonly access = inject(Access);
  private readonly staff = inject(StaffService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  /** Lowest level first: the role made most often. */
  protected readonly roles = computed(() =>
    [...STAFF_ROLES].reverse().filter((r) => {
      const p = createPermission(r);
      return !!p && this.access.can(p);
    }),
  );
  protected readonly role = signal<StaffRole>(this.roles()[0] ?? 'SUPPORT');
  protected readonly minPassword = STAFF_PASSWORD_MIN;
  protected form = { email: '', password: '', firstName: '', lastName: '', phone: '', preferredLanguage: 'fr', specialty: '', coverageArea: '' };
  protected readonly errors = signal<Record<string, Message>>({});
  protected readonly taken = signal(false);
  protected readonly saving = signal(false);

  protected valid(): boolean {
    const f = this.form;
    return !!f.email.trim() && f.password.length >= this.minPassword && !!f.firstName.trim() && !!f.lastName.trim();
  }

  protected err(field: string): Message {
    return this.errors()['account.' + field] ?? '';
  }

  protected save(): void {
    if (this.saving() || !this.valid()) return;
    const f = this.form;
    const account = {
      email: f.email.trim(),
      password: f.password,
      firstName: f.firstName.trim(),
      lastName: f.lastName.trim(),
      phone: textOrNull(f.phone),
      preferredLanguage: f.preferredLanguage,
    };
    const role = this.role();
    // Both answers lead to the member's page, which is by account id.
    const request: Observable<string> =
      role === 'SUPPORT'
        ? this.staff
            .createAgent({ account, profile: { specialty: textOrNull(f.specialty), coverageArea: textOrNull(f.coverageArea) } })
            .pipe(map((a) => a.account.userId))
        : this.staff.create({ role, account }).pipe(map((m) => m.id));
    this.saving.set(true);
    this.errors.set({});
    this.taken.set(false);
    request.subscribe({
      next: (id) => {
        this.saving.set(false);
        this.toasts.success('ACCOUNT.CREATED');
        void this.router.navigate(['/team', id], { replaceUrl: true });
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.form.password = '';
        this.errors.set(fieldErrors(e));
        this.taken.set(ApiError.from(e).code === 'AUTH_EMAIL_TAKEN');
        this.toasts.error(errorKey(e));
      },
    });
  }
}
