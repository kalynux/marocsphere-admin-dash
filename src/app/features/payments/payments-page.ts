import { ChangeDetectionStrategy, Component, effect, inject, input, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AdminPayment, PAYMENT_STATUSES } from '@core/models/admin';
import { MoneyService } from '@core/services/money.service';
import { FilterChip } from '@shared/ui/filter-chip';
import { Pager } from '@shared/ui/pager';
import { MadPipe, WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { TableRoles } from '@shared/ui/table-roles';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { paymentStatusClasses } from '@shared/utils/status-styles';

/** Card payments of bookings and checkouts, newest first. */
@Component({
  selector: 'app-payments-page',
  imports: [FormsModule, RouterLink, TranslatePipe, FilterChip, Pager, MadPipe, WhenPipe, StateView, StatusBadge, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'PAYMENTS.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'PAYMENTS.SUBTITLE' | translate }}</p>
    <div class="mt-5 flex flex-wrap items-center gap-2">
      <button type="button" class="chip" [class.chip-active]="!status()" (click)="set({ status: '' })">{{ 'ORDERS.ALL' | translate }}</button>
      @for (s of statuses; track s) {
        <button type="button" class="chip" [class.chip-active]="status() === s" (click)="set({ status: s })">{{ 'PAYMENT_STATUS.' + s | translate }}</button>
      }
      <select class="input ms-auto w-auto" [ngModel]="purpose() ?? ''" (ngModelChange)="set({ purpose: $event })" [attr.aria-label]="'PAYMENTS.COL_FOR' | translate">
        <option value="">{{ 'PAYMENTS.ALL_PURPOSES' | translate }}</option>
        <option value="BOOKING">{{ 'PURPOSE.BOOKING' | translate }}</option>
        <option value="ORDER">{{ 'PURPOSE.ORDER' | translate }}</option>
      </select>
      @if (purposeId()) { <app-filter-chip label="PAYMENTS.FILTER_PURPOSE" [value]="purposeId()!" (clear)="set({ purposeId: '' })" /> }
    </div>
    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="PAYMENTS.EMPTY" />
      } @else {
        <div class="table-card">
          <table class="table @max-3xl:table-stack">
            <thead>
              <tr>
                <th>{{ 'PAYMENTS.COL_PAYMENT' | translate }}</th>
                <th>{{ 'PAYMENTS.COL_FOR' | translate }}</th>
                <th class="text-end">{{ 'PAYMENTS.COL_AMOUNT' | translate }}</th>
                <th class="text-end">{{ 'PAYMENT.REFUNDED' | translate }}</th>
                <th>{{ 'ORDERS.COL_STATUS' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (p of list.items(); track p.id) {
                <tr class="cursor-pointer hover:bg-muted/50" tabindex="-1" [routerLink]="['/payments', p.id]">
                  <td class="cell-title">
                    <a [routerLink]="['/payments', p.id]" class="font-mono text-xs font-semibold hover:text-primary">{{ p.providerIntentId || p.id }}</a>
                    <p class="text-xs text-muted-foreground">{{ p.createdAt | when }} · {{ p.provider }}</p>
                    @if (p.capturedAt) { <p class="text-xs text-muted-foreground">{{ 'PAYMENTS.CAPTURED_ON' | translate: { at: (p.capturedAt | when) } }}</p> }
                  </td>
                  <td [attr.data-label]="'PAYMENTS.COL_FOR' | translate" class="text-sm">{{ 'PURPOSE.' + p.purpose | translate }}</td>
                  <td [attr.data-label]="'PAYMENTS.COL_AMOUNT' | translate" class="whitespace-nowrap text-end text-sm tabular-nums">{{ p.amount | mad }}</td>
                  <td [attr.data-label]="'PAYMENT.REFUNDED' | translate" class="whitespace-nowrap text-end text-sm tabular-nums">{{ p.amountRefunded ? (p.amountRefunded | mad) : '–' }}</td>
                  <td class="cell-status"><app-badge [tone]="statusClasses(p.status)">{{ 'PAYMENT_STATUS.' + p.status | translate }}</app-badge></td>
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
export class PaymentsPage {
  private readonly money = inject(MoneyService);
  private readonly router = inject(Router);

  readonly status = input<string>();
  readonly purpose = input<string>();
  readonly purposeId = input<string>();

  protected readonly statuses = PAYMENT_STATUSES;
  protected readonly statusClasses = paymentStatusClasses;
  protected readonly list = new PagedList<AdminPayment>((q) => this.money.payments(q), () => ({ status: this.status(), purpose: this.purpose(), purposeId: this.purposeId() }));

  constructor() {
    effect(() => {
      this.status();
      this.purpose();
      this.purposeId();
      untracked(() => this.list.load());
    });
  }

  protected set(change: Record<string, string>): void {
    setQuery(this.router, change);
  }
}
