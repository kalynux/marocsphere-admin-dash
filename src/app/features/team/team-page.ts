import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Access } from '@core/auth/access';
import { createPermission, staffPermission } from '@core/auth/staff-rules';
import { ACCOUNT_STATUSES, STAFF_ROLES } from '@core/models/account';
import { StaffMember } from '@core/models/admin';
import { StaffService } from '@core/services/staff.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { TableRoles } from '@shared/ui/table-roles';
import { fullName } from '@shared/utils/format';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { accountStatusClasses } from '@shared/utils/status-styles';

/** The staff the member may see, by role and status. */
@Component({
  selector: 'app-team-page',
  imports: [FormsModule, RouterLink, TranslatePipe, Icon, Pager, WhenPipe, StateView, StatusBadge, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="page-title">{{ 'TEAM.TITLE' | translate }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ 'TEAM.SUBTITLE' | translate }}</p>
      </div>
      @if (canCreate()) {
        <a class="btn-primary" routerLink="/team/new"><app-icon name="plus" [size]="18" /> {{ 'TEAM.NEW' | translate }}</a>
      }
    </div>

    <div class="mt-5 flex flex-wrap items-center gap-2">
      <button type="button" class="chip" [class.chip-active]="!roleFilter()" (click)="set({ role: '' })">{{ 'TEAM.ALL_ROLES' | translate }}</button>
      @for (r of roles(); track r) {
        <button type="button" class="chip" [class.chip-active]="roleFilter() === r" (click)="set({ role: r })">{{ 'ROLES.' + r | translate }}</button>
      }
      <select class="input ms-auto w-auto" [ngModel]="statusFilter()" (ngModelChange)="set({ status: $event })" [attr.aria-label]="'ACCOUNTS.COL_STATUS' | translate">
        <option value="">{{ 'ACCOUNTS.OPEN' | translate }}</option>
        @for (s of statuses; track s) { <option [value]="s">{{ 'ACCOUNT_STATUS.' + s | translate }}</option> }
      </select>
      <form class="flex gap-2" (ngSubmit)="set({ q: text.trim() })" role="search">
        <input name="q" class="input w-56" [placeholder]="'ACCOUNTS.SEARCH' | translate" [(ngModel)]="text" [attr.aria-label]="'COMMON.SEARCH' | translate" />
        <button type="submit" class="btn-secondary" [attr.aria-label]="'COMMON.SEARCH' | translate"><app-icon name="search" [size]="18" /></button>
      </form>
    </div>

    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="TEAM.EMPTY" />
      } @else {
        <div class="table-card">
          <table class="table @max-2xl:table-stack">
            <thead>
              <tr>
                <th>{{ 'ACCOUNTS.COL_NAME' | translate }}</th>
                <th>{{ 'TEAM.COL_ROLE' | translate }}</th>
                <th>{{ 'ACCOUNTS.COL_LAST_LOGIN' | translate }}</th>
                <th>{{ 'ACCOUNTS.COL_STATUS' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (m of list.items(); track m.id) {
                <tr class="cursor-pointer hover:bg-muted/50" tabindex="-1" [routerLink]="['/team', m.id]">
                  <td class="cell-title">
                    <a [routerLink]="['/team', m.id]" class="font-semibold hover:text-primary">{{ name(m) || ('COMMON.CLOSED_ACCOUNT' | translate) }}</a>
                    <p class="text-xs text-muted-foreground">{{ m.account.email }}</p>
                  </td>
                  <td [attr.data-label]="'TEAM.COL_ROLE' | translate">
                    {{ 'ROLES.' + m.role | translate }}
                    <p class="text-xs text-muted-foreground">{{ m.level === null ? ('TEAM.READ_ONLY' | translate) : ('TEAM.LEVEL' | translate: { level: m.level }) }}</p>
                  </td>
                  <td [attr.data-label]="'ACCOUNTS.COL_LAST_LOGIN' | translate" class="whitespace-nowrap text-sm">{{ m.account.lastLoginAt ? (m.account.lastLoginAt | when) : '–' }}</td>
                  <td class="cell-status"><app-badge [tone]="statusClasses(m.account.status)">{{ 'ACCOUNT_STATUS.' + m.account.status | translate }}</app-badge></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>
  `,
})
export class TeamPage {
  private readonly access = inject(Access);
  private readonly staff = inject(StaffService);
  private readonly router = inject(Router);

  readonly role = input<string>();
  readonly status = input<string>();
  readonly q = input<string>();

  protected readonly roles = computed(() => STAFF_ROLES.filter((r) => this.access.can(staffPermission(r, 'VIEW')!)));
  protected readonly canCreate = computed(() => STAFF_ROLES.some((r) => {
    const p = createPermission(r);
    return !!p && this.access.can(p);
  }));
  protected readonly roleFilter = linkedSignal(() => this.role() ?? '');
  protected readonly statusFilter = linkedSignal(() => this.status() ?? '');
  protected readonly statuses = ACCOUNT_STATUSES;
  protected readonly statusClasses = accountStatusClasses;
  protected text = '';
  protected readonly list = new PagedList<StaffMember>(
    (q) => this.staff.list(q),
    () => ({ role: this.role(), status: this.status(), q: this.q() }),
  );

  constructor() {
    // Filters live in the address: any change loads again.
    effect(() => {
      this.role();
      this.status();
      this.q();
      untracked(() => {
        this.text = this.q() ?? '';
        this.list.load();
      });
    });
  }

  protected set(change: Record<string, string>): void {
    setQuery(this.router, change);
  }

  protected name(m: StaffMember): string {
    return fullName(m.account.firstName, m.account.lastName);
  }
}
