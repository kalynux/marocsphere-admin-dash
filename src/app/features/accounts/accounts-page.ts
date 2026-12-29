import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Access } from '@core/auth/access';
import { ACCOUNT_STATUSES } from '@core/models/account';
import { ACCOUNT_KINDS, AccountKind, AnyProfile, ArtisanProfile, DmcProfile, GuideProfile } from '@core/models/admin';
import { AccountsService } from '@core/services/accounts.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { DayPipe, LabelPipe, WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { TableRoles } from '@shared/ui/table-roles';
import { fullName } from '@shared/utils/format';
import { currentLang } from '@shared/utils/lang';
import { countryName } from '@shared/utils/names';
import { PagedList } from '@shared/utils/paged-list';
import { accountStatusClasses, certificationClasses } from '@shared/utils/status-styles';
import { NotFoundPage } from '../not-found/not-found-page';

/** Marketplace accounts of one kind, by status and searched by name or email. */
@Component({
  selector: 'app-accounts-page',
  imports: [FormsModule, RouterLink, TranslatePipe, Icon, Pager, DayPipe, LabelPipe, WhenPipe, StateView, StatusBadge, NotFoundPage, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!known()) {
      <app-not-found-page />
    } @else {
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="page-title">{{ 'ACCOUNTS.TITLE' | translate }}</h1>
          <p class="mt-1 text-sm text-muted-foreground">{{ 'ACCOUNTS.SUBTITLE' | translate }}</p>
        </div>
        @if (access.can('ACCOUNTS_EDIT')) {
          <a class="btn-primary" [routerLink]="['/accounts', kind(), 'new']"><app-icon name="plus" [size]="18" /> {{ 'ACCOUNTS.NEW_' + kind().toUpperCase() | translate }}</a>
        }
      </div>

      <nav class="mt-5 flex flex-wrap gap-1 border-b border-border" [attr.aria-label]="'ACCOUNTS.KINDS' | translate">
        @for (k of kinds; track k) {
          <a class="tab" [class.tab-active]="k === kind()" [routerLink]="['/accounts', k]">{{ 'KIND.' + k | translate }}</a>
        }
      </nav>

      <div class="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" class="chip" [class.chip-active]="!filter()" (click)="setStatus('')">{{ 'ACCOUNTS.OPEN' | translate }}</button>
        @for (s of statuses; track s) {
          <button type="button" class="chip" [class.chip-active]="filter() === s" (click)="setStatus(s)">{{ 'ACCOUNT_STATUS.' + s | translate }}</button>
        }
        <form class="ms-auto flex gap-2" (ngSubmit)="search()" role="search">
          <label class="sr-only" for="q">{{ 'COMMON.SEARCH' | translate }}</label>
          <input id="q" name="q" class="input w-64" [placeholder]="'ACCOUNTS.SEARCH' | translate" [(ngModel)]="text" />
          <button type="submit" class="btn-secondary" [attr.aria-label]="'COMMON.SEARCH' | translate"><app-icon name="search" [size]="18" /></button>
        </form>
      </div>

      <div class="mt-4">
        @if (list.loading()) {
          <app-state kind="loading" />
        } @else if (list.error()) {
          <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
        } @else if (!list.items().length) {
          <app-state kind="empty" message="ACCOUNTS.EMPTY" />
        } @else {
          <div class="table-card">
            <table class="table @max-3xl:table-stack">
              <thead>
                <tr>
                  <th>{{ 'ACCOUNTS.COL_NAME' | translate }}</th>
                  <th>{{ 'ACCOUNTS.COL_' + kind().toUpperCase() | translate }}</th>
                  <th>{{ 'ACCOUNTS.COL_LAST_LOGIN' | translate }}</th>
                  <th>{{ 'ACCOUNTS.COL_SINCE' | translate }}</th>
                  <th>{{ 'ACCOUNTS.COL_STATUS' | translate }}</th>
                </tr>
              </thead>
              <tbody>
                @for (p of list.items(); track p.id) {
                  <tr class="cursor-pointer hover:bg-muted/50" tabindex="-1" [routerLink]="['/accounts', kind(), p.id]">
                    <td class="cell-title">
                      <a [routerLink]="['/accounts', kind(), p.id]" class="font-semibold hover:text-primary">{{ name(p) || ('COMMON.CLOSED_ACCOUNT' | translate) }}</a>
                      <p class="text-xs text-muted-foreground">{{ p.account.email }}</p>
                    </td>
                    <td [attr.data-label]="'ACCOUNTS.COL_' + kind().toUpperCase() | translate">
                      @switch (kind()) {
                        @case ('clients') { {{ country(p.account.nationality) || '–' }} }
                        @case ('artisans') {
                          {{ asArtisan(p).craftCategory | label: 'CRAFT.' }}
                          <p class="text-xs text-muted-foreground">{{ asArtisan(p).city }}{{ asArtisan(p).cooperative ? ' · ' + asArtisan(p).cooperative!.name : '' }}</p>
                        }
                        @case ('guides') {
                          <app-badge [tone]="certClasses(asGuide(p).certificationStatus)">{{ 'CERTIFICATION.' + asGuide(p).certificationStatus | translate }}</app-badge>
                          <p class="text-xs text-muted-foreground">{{ asGuide(p).city }}</p>
                        }
                        @case ('dmcs') { {{ asDmc(p).companyName }} }
                      }
                    </td>
                    <td [attr.data-label]="'ACCOUNTS.COL_LAST_LOGIN' | translate" class="whitespace-nowrap text-sm">{{ p.account.lastLoginAt ? (p.account.lastLoginAt | when) : '–' }}</td>
                    <td [attr.data-label]="'ACCOUNTS.COL_SINCE' | translate" class="whitespace-nowrap text-sm">{{ p.createdAt | day }}</td>
                    <td class="cell-status"><app-badge [tone]="statusClasses(p.account.status)">{{ 'ACCOUNT_STATUS.' + p.account.status | translate }}</app-badge></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [meta]="list.meta()" (go)="list.load($event)" />
        }
      </div>
    }
  `,
})
export class AccountsPage {
  protected readonly access = inject(Access);
  private readonly accounts = inject(AccountsService);
  private readonly router = inject(Router);
  private readonly lang = currentLang();

  readonly kind = input.required<AccountKind>();
  readonly status = input<string>();
  readonly q = input<string>();

  protected readonly kinds = ACCOUNT_KINDS;
  protected readonly statuses = ACCOUNT_STATUSES;
  protected readonly known = computed(() => (ACCOUNT_KINDS as readonly string[]).includes(this.kind()));
  protected readonly filter = linkedSignal(() => this.status() ?? '');
  protected text = '';
  protected readonly statusClasses = accountStatusClasses;
  protected readonly certClasses = certificationClasses;
  protected readonly list = new PagedList<AnyProfile>(
    (query) => this.accounts.list(this.kind(), query),
    () => ({ status: this.filter(), q: this.q() }),
  );

  constructor() {
    // A tab is the same page with another kind: load again when it changes.
    effect(() => {
      const kind = this.kind();
      this.q();
      this.filter();
      if (!(ACCOUNT_KINDS as readonly string[]).includes(kind)) return;
      untracked(() => {
        this.text = this.q() ?? '';
        this.list.load();
      });
    });
  }

  protected setStatus(status: string): void {
    this.navigate({ status: status || null, q: this.q() || null });
    this.filter.set(status);
  }

  protected search(): void {
    this.navigate({ status: this.filter() || null, q: this.text.trim() || null });
  }

  private navigate(queryParams: Record<string, string | null>): void {
    void this.router.navigate([], { queryParams, replaceUrl: true });
  }

  protected name(p: AnyProfile): string {
    return fullName(p.account.firstName, p.account.lastName);
  }

  protected country(code: string | null): string {
    return countryName(code, this.lang());
  }

  protected asArtisan(p: AnyProfile): ArtisanProfile {
    return p as ArtisanProfile;
  }

  protected asGuide(p: AnyProfile): GuideProfile {
    return p as GuideProfile;
  }

  protected asDmc(p: AnyProfile): DmcProfile {
    return p as DmcProfile;
  }
}
