import { ChangeDetectionStrategy, Component, effect, inject, input, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AdminOrder, ORDER_STATUSES } from '@core/models/admin';
import { OperationsService } from '@core/services/operations.service';
import { FilterChip } from '@shared/ui/filter-chip';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { MadPipe, WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { TableRoles } from '@shared/ui/table-roles';
import { fullName } from '@shared/utils/format';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { orderStatusClasses } from '@shared/utils/status-styles';

/** Every product order, newest first: one per artisan in a checkout. */
@Component({
  selector: 'app-orders-page',
  imports: [FormsModule, RouterLink, TranslatePipe, FilterChip, Icon, Pager, MadPipe, WhenPipe, StateView, StatusBadge, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'ORDERS.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'ORDERS.SUBTITLE' | translate }}</p>

    <div class="mt-5 flex flex-wrap items-center gap-2">
      <button type="button" class="chip" [class.chip-active]="!status()" (click)="set({ status: '' })">{{ 'ORDERS.ALL' | translate }}</button>
      @for (s of statuses; track s) {
        <button type="button" class="chip" [class.chip-active]="status() === s" (click)="set({ status: s })">{{ 'ORDER_STATUS.' + s | translate }}</button>
      }
      <form class="ms-auto flex gap-2" (ngSubmit)="set({ reference: text.trim() })" role="search">
        <input name="ref" class="input w-48" [placeholder]="'ORDERS.REFERENCE' | translate" [(ngModel)]="text" [attr.aria-label]="'ORDERS.REFERENCE' | translate" />
        <button type="submit" class="btn-secondary" [attr.aria-label]="'COMMON.SEARCH' | translate"><app-icon name="search" [size]="18" /></button>
      </form>
    </div>
    @if (clientId() || artisanId() || checkoutId()) {
      <div class="mt-3 flex flex-wrap gap-2">
        @if (clientId()) { <app-filter-chip label="ORDERS.FILTER_CLIENT" [value]="clientId()!" (clear)="set({ clientId: '' })" /> }
        @if (artisanId()) { <app-filter-chip label="ORDERS.FILTER_ARTISAN" [value]="artisanId()!" (clear)="set({ artisanId: '' })" /> }
        @if (checkoutId()) { <app-filter-chip label="ORDERS.FILTER_CHECKOUT" [value]="checkoutId()!" (clear)="set({ checkoutId: '' })" /> }
      </div>
    }

    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="ORDERS.EMPTY" />
      } @else {
        <div class="table-card">
          <table class="table @max-2xl:table-stack">
            <thead>
              <tr>
                <th>{{ 'ORDERS.COL_REFERENCE' | translate }}</th>
                <th>{{ 'ORDERS.COL_CLIENT' | translate }}</th>
                <th>{{ 'ORDERS.COL_ARTISAN' | translate }}</th>
                <th class="text-end">{{ 'ORDERS.COL_TOTAL' | translate }}</th>
                <th>{{ 'ORDERS.COL_STATUS' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (o of list.items(); track o.id) {
                <tr class="cursor-pointer hover:bg-muted/50" tabindex="-1" [routerLink]="['/orders', o.id]">
                  <td class="cell-title">
                    <a [routerLink]="['/orders', o.id]" class="font-semibold hover:text-primary">{{ o.reference }}</a>
                    <p class="text-xs text-muted-foreground">{{ o.createdAt | when }} · {{ 'ORDERS.ITEM_COUNT' | translate: { count: o.items.length } }}</p>
                  </td>
                  <td [attr.data-label]="'ORDERS.COL_CLIENT' | translate" class="text-sm">{{ fullName(o.client?.firstName, o.client?.lastName) || ('COMMON.CLOSED_ACCOUNT' | translate) }}</td>
                  <td [attr.data-label]="'ORDERS.COL_ARTISAN' | translate" class="text-sm">
                    {{ fullName(o.artisan.firstName, o.artisan.lastName) || ('COMMON.CLOSED_ACCOUNT' | translate) }}
                    @if (o.artisan.cooperativeName) { <p class="text-xs text-muted-foreground">{{ o.artisan.cooperativeName }}</p> }
                  </td>
                  <td [attr.data-label]="'ORDERS.COL_TOTAL' | translate" class="whitespace-nowrap text-end text-sm tabular-nums">{{ o.total | mad }}</td>
                  <td class="cell-status"><app-badge [tone]="statusClasses(o.status)">{{ 'ORDER_STATUS.' + o.status | translate }}</app-badge></td>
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
export class OrdersPage {
  private readonly operations = inject(OperationsService);
  private readonly router = inject(Router);

  readonly status = input<string>();
  readonly reference = input<string>();
  readonly clientId = input<string>();
  readonly artisanId = input<string>();
  readonly checkoutId = input<string>();

  protected readonly statuses = ORDER_STATUSES;
  protected readonly statusClasses = orderStatusClasses;
  protected readonly fullName = fullName;
  protected text = '';
  protected readonly list = new PagedList<AdminOrder>(
    (q) => this.operations.orders(q),
    () => ({ status: this.status(), reference: this.reference(), clientId: this.clientId(), artisanId: this.artisanId(), checkoutId: this.checkoutId() }),
  );

  constructor() {
    effect(() => {
      this.status();
      this.reference();
      this.clientId();
      this.artisanId();
      this.checkoutId();
      untracked(() => {
        this.text = this.reference() ?? '';
        this.list.load();
      });
    });
  }

  protected set(change: Record<string, string>): void {
    setQuery(this.router, change);
  }
}
