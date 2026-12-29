import { ChangeDetectionStrategy, Component, effect, inject, input, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { SHIPMENT_STATUSES, Shipment } from '@core/models/admin';
import { OperationsService } from '@core/services/operations.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { TableRoles } from '@shared/ui/table-roles';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { shipmentStatusClasses } from '@shared/utils/status-styles';

/** Every parcel, newest first, by tracking status or number. */
@Component({
  selector: 'app-shipments-page',
  imports: [FormsModule, RouterLink, TranslatePipe, Icon, Pager, WhenPipe, StateView, StatusBadge, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'SHIPMENTS.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'SHIPMENTS.SUBTITLE' | translate }}</p>
    <div class="mt-5 flex flex-wrap items-center gap-2">
      <select class="input w-auto" [ngModel]="status() ?? ''" (ngModelChange)="set({ status: $event })" [attr.aria-label]="'ORDERS.COL_STATUS' | translate">
        <option value="">{{ 'BOOKINGS.ALL_STATUSES' | translate }}</option>
        @for (s of statuses; track s) { <option [value]="s">{{ 'SHIPMENT_STATUS.' + s | translate }}</option> }
      </select>
      <form class="ms-auto flex gap-2" (ngSubmit)="set({ trackingNumber: text.trim() })" role="search">
        <input name="tn" class="input w-56" [placeholder]="'SHIPMENTS.TRACKING' | translate" [(ngModel)]="text" [attr.aria-label]="'SHIPMENTS.TRACKING' | translate" />
        <button type="submit" class="btn-secondary" [attr.aria-label]="'COMMON.SEARCH' | translate"><app-icon name="search" [size]="18" /></button>
      </form>
    </div>
    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="SHIPMENTS.EMPTY" />
      } @else {
        <div class="table-card">
          <table class="table @max-2xl:table-stack">
            <thead>
              <tr>
                <th>{{ 'SHIPMENTS.TRACKING' | translate }}</th>
                <th>{{ 'SHIPMENTS.COL_ORDER' | translate }}</th>
                <th>{{ 'SHIPMENTS.COL_ROUTE' | translate }}</th>
                <th>{{ 'SHIPMENTS.COL_LAST' | translate }}</th>
                <th>{{ 'ORDERS.COL_STATUS' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (s of list.items(); track s.id) {
                <tr class="cursor-pointer hover:bg-muted/50" tabindex="-1" [routerLink]="['/shipments', s.id]">
                  <td class="cell-title">
                    <a [routerLink]="['/shipments', s.id]" class="font-mono font-semibold hover:text-primary">{{ s.trackingNumber }}</a>
                    <p class="text-xs text-muted-foreground">{{ s.carrier }} · {{ s.service }}</p>
                  </td>
                  <td [attr.data-label]="'SHIPMENTS.COL_ORDER' | translate" class="text-sm">{{ s.orderReference }}</td>
                  <td [attr.data-label]="'SHIPMENTS.COL_ROUTE' | translate" class="text-sm">{{ s.from?.city }} → {{ s.to?.city }}{{ s.international ? ' (' + s.to?.countryCode + ')' : '' }}</td>
                  <td [attr.data-label]="'SHIPMENTS.COL_LAST' | translate" class="whitespace-nowrap text-sm">{{ (s.events.at(-1)?.at ?? s.createdAt) | when }}</td>
                  <td class="cell-status"><app-badge [tone]="statusClasses(s.status)">{{ 'SHIPMENT_STATUS.' + s.status | translate }}</app-badge></td>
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
export class ShipmentsPage {
  private readonly operations = inject(OperationsService);
  private readonly router = inject(Router);

  readonly status = input<string>();
  readonly trackingNumber = input<string>();

  protected readonly statuses = SHIPMENT_STATUSES;
  protected readonly statusClasses = shipmentStatusClasses;
  protected text = '';
  protected readonly list = new PagedList<Shipment>((q) => this.operations.shipments(q), () => ({ status: this.status(), trackingNumber: this.trackingNumber() }));

  constructor() {
    effect(() => {
      this.status();
      this.trackingNumber();
      untracked(() => {
        this.text = this.trackingNumber() ?? '';
        this.list.load();
      });
    });
  }

  protected set(change: Record<string, string>): void {
    setQuery(this.router, change);
  }
}
