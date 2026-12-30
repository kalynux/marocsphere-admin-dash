import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Access } from '@core/auth/access';
import { Passport } from '@core/models/passport';
import { PassportsService } from '@core/services/passports.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { StateView } from '@shared/ui/state';
import { TableRoles } from '@shared/ui/table-roles';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';

/** The passports of the objects, the last number first. */
@Component({
  selector: 'app-passports-page',
  imports: [FormsModule, RouterLink, TranslatePipe, Icon, Pager, StateView, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="max-w-2xl">
        <h1 class="page-title">{{ 'PASSPORTS.TITLE' | translate }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ 'PASSPORTS.SUBTITLE' | translate }}</p>
      </div>
      @if (canEdit()) { <a routerLink="/passports/new" class="btn-primary"><app-icon name="plus" [size]="16" /> {{ 'PASSPORTS.NEW' | translate }}</a> }
    </div>
    <div class="mt-5">
      <form class="flex gap-2" (ngSubmit)="search()" role="search">
        <input id="q" name="q" class="input w-56" [placeholder]="'PASSPORTS.SEARCH' | translate" [(ngModel)]="text" [attr.aria-label]="'PASSPORTS.SEARCH' | translate" />
        <button type="submit" class="btn-secondary" [attr.aria-label]="'COMMON.SEARCH' | translate"><app-icon name="search" [size]="18" /></button>
      </form>
    </div>
    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" [message]="filters().q ? 'LISTINGS.NO_MATCH' : 'PASSPORTS.NONE'" />
      } @else {
        <div class="table-card">
          <table class="table @max-3xl:table-stack">
            <thead>
              <tr>
                <th class="w-2/5">{{ 'PASSPORTS.COL_OBJECT' | translate }}</th>
                <th>{{ 'ROLES.ARTISAN' | translate }}</th>
                <th>{{ 'LISTINGS.COL_STATE' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (p of list.items(); track p.id) {
                <tr>
                  <td class="cell-title"><a [routerLink]="['/passports', p.id]" dir="auto" class="font-semibold wrap-anywhere text-primary hover:underline">{{ p.number }} · {{ p.name }}</a></td>
                  <td [attr.data-label]="'ROLES.ARTISAN' | translate">{{ p.artisan?.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}@if (p.cooperative) { · {{ p.cooperative.name }} }</td>
                  <td [attr.data-label]="'LISTINGS.COL_STATE' | translate">{{ (p.publishedAt ? 'PASSPORTS.ON_SITE' : 'PASSPORTS.OFF_SITE') | translate }}</td>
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
export class PassportsPage {
  private readonly passports = inject(PassportsService);
  private readonly router = inject(Router);
  private readonly access = inject(Access);

  protected readonly canEdit = computed(() => this.access.can('COOPERATIVES_EDIT'));
  readonly q = input<string>();
  protected readonly filters = computed(() => ({ q: this.q() }));
  protected text = '';
  protected readonly list = new PagedList<Passport>(
    (query) => this.passports.list(query),
    () => this.filters(),
  );

  constructor() {
    effect(() => {
      this.filters();
      untracked(() => {
        this.text = this.q() ?? '';
        this.list.load();
      });
    });
  }

  protected search(): void {
    setQuery(this.router, { q: this.text.trim() });
  }
}
