import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { AdminOrder, REFUNDABLE_ORDER } from '@core/models/admin';
import { OperationsService } from '@core/services/operations.service';
import { History } from '@shared/ui/history';
import { Icon } from '@shared/ui/icon';
import { MadPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { fromCentimes, fullName, toCentimes } from '@shared/utils/format';
import { valueOf } from '@shared/utils/resource';
import { orderStatusClasses, paymentStatusClasses, shipmentStatusClasses } from '@shared/utils/status-styles';

/**
 * One order: items, delivery, parcel, money and history. Staff cancel it before it ships (all
 * refunded unless they give a smaller amount) or refund a damaged or lost parcel later.
 */
@Component({
  selector: 'app-order-page',
  imports: [FormsModule, RouterLink, TranslatePipe, History, Icon, MadPipe, WhenPipe, ReasonDialog, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/orders" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'ORDERS.TITLE' | translate }}</a>
    @if (o(); as o) {
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="page-title flex flex-wrap items-center gap-2">
            {{ o.reference }}
            <app-badge [tone]="statusClasses(o.status)">{{ 'ORDER_STATUS.' + o.status | translate }}</app-badge>
          </h1>
          <p class="mt-1 text-sm text-muted-foreground">{{ 'ORDER.PLACED' | translate: { at: (o.createdAt | when) } }}</p>
        </div>
        <div class="flex flex-wrap gap-2">
          @if (canCancel()) { <button type="button" class="btn-danger" (click)="openCancel()">{{ 'ORDER.CANCEL' | translate }}</button> }
          @if (canRefund()) { <button type="button" class="btn-secondary" (click)="openRefund()">{{ 'ORDER.REFUND' | translate }}</button> }
        </div>
      </div>

      <div class="mt-6 grid gap-6 lg:grid-cols-3">
        <div class="space-y-6 lg:col-span-2">
          <section class="card overflow-x-auto">
            <h2 class="section-title">{{ 'ORDER.ITEMS' | translate }}</h2>
            <table class="table mt-2 text-sm">
              <tbody>
                @for (i of o.items; track i.productId) {
                  <tr>
                    <td class="flex items-center gap-3">
                      @if (i.imageUrl) { <img [src]="i.imageUrl" alt="" class="h-10 w-10 rounded object-cover" loading="lazy" /> }
                      {{ i.name }}
                    </td>
                    <td class="whitespace-nowrap text-end tabular-nums">{{ i.quantity }} × {{ i.unitPrice | mad }}</td>
                    <td class="whitespace-nowrap text-end font-semibold tabular-nums">{{ i.lineTotal | mad }}</td>
                  </tr>
                }
              </tbody>
            </table>
            <dl class="mt-3 space-y-1 border-t border-border pt-3 text-sm">
              <div class="flex justify-between"><dt>{{ 'ORDER.SUBTOTAL' | translate }}</dt><dd class="tabular-nums">{{ o.itemsSubtotal | mad }}</dd></div>
              <div class="flex justify-between"><dt>{{ 'ORDER.SHIPPING' | translate }}</dt><dd class="tabular-nums">{{ o.shippingFee | mad }}</dd></div>
              <div class="flex justify-between font-semibold"><dt>{{ 'ORDER.TOTAL' | translate }}</dt><dd class="tabular-nums">{{ o.total | mad }}</dd></div>
            </dl>
          </section>

          <section class="card grid gap-6 sm:grid-cols-2">
            <div>
              <h2 class="section-title">{{ 'ORDERS.COL_CLIENT' | translate }}</h2>
              <p class="mt-2 font-medium">{{ fullName(o.client?.firstName, o.client?.lastName) || ('COMMON.CLOSED_ACCOUNT' | translate) }}</p>
              @if (o.shippingAddress; as a) {
                <p class="mt-2 text-sm text-muted-foreground">{{ a.fullName }}<br />{{ a.line1 }}@if (a.line2) {, {{ a.line2 }}}<br />{{ a.postalCode }} {{ a.city }}, {{ a.countryCode }}<br />{{ a.phone }}</p>
              }
              @if (o.client && access.can('ACCOUNTS_VIEW')) {
                <a class="mt-2 inline-block text-sm font-semibold text-primary hover:underline" [routerLink]="['/accounts', 'clients', o.client.id]">{{ 'COMMON.OPEN_ACCOUNT' | translate }}</a>
              }
            </div>
            <div>
              <h2 class="section-title">{{ 'ROLES.ARTISAN' | translate }}</h2>
              <p class="mt-2 font-medium">{{ fullName(o.artisan.firstName, o.artisan.lastName) || ('COMMON.CLOSED_ACCOUNT' | translate) }}</p>
              <p class="text-sm text-muted-foreground">{{ o.artisan.city }}{{ o.artisan.cooperativeName ? ' · ' + o.artisan.cooperativeName : '' }}</p>
              @if (access.can('ACCOUNTS_VIEW')) {
                <a class="mt-2 inline-block text-sm font-semibold text-primary hover:underline" [routerLink]="['/accounts', 'artisans', o.artisan.id]">{{ 'COMMON.OPEN_ACCOUNT' | translate }}</a>
              }
            </div>
          </section>

          <section class="card">
            <h2 class="section-title">{{ 'ORDER.PARCEL' | translate }}</h2>
            @if (o.tracking; as t) {
              <p class="mt-2 flex flex-wrap items-center gap-2 text-sm">
                {{ t.carrier }} · {{ t.service }} · <span class="font-mono">{{ t.trackingNumber }}</span>
                <app-badge [tone]="shipmentClasses(t.status)">{{ 'SHIPMENT_STATUS.' + t.status | translate }}</app-badge>
              </p>
              <a class="mt-2 inline-block text-sm font-semibold text-primary hover:underline" routerLink="/shipments" [queryParams]="{ trackingNumber: t.trackingNumber }">{{ 'ORDER.OPEN_PARCEL' | translate }}</a>
            } @else {
              <p class="mt-2 text-sm text-muted-foreground">
                {{ 'ORDER.NOT_SHIPPED' | translate }}
                @if (o.status === 'TO_SHIP' && o.shipBy) { {{ 'ORDER.SHIP_BY' | translate: { at: (o.shipBy | when) } }} }
              </p>
            }
            @if (o.shipping) {
              <p class="mt-2 text-xs text-muted-foreground">{{ 'ORDER.CHOSEN_SHIPPING' | translate: { carrier: o.shipping.carrier, service: o.shipping.service } }}{{ o.shipping.international ? ' · ' + ('ORDER.INTERNATIONAL' | translate) : '' }}</p>
            }
          </section>
        </div>

        <div class="space-y-6">
          <section class="card">
            <h2 class="section-title">{{ 'BOOKING.MONEY' | translate }}</h2>
            <dl class="mt-3 space-y-2 text-sm">
              <div class="flex items-center justify-between"><dt>{{ 'BOOKING.PAYMENT' | translate }}</dt><dd><app-badge [tone]="paymentClasses(o.paymentStatus)">{{ 'ORDER_PAYMENT.' + o.paymentStatus | translate }}</app-badge></dd></div>
              @if (o.paidAt) { <div class="flex justify-between"><dt>{{ 'ORDER.PAID_AT' | translate }}</dt><dd>{{ o.paidAt | when }}</dd></div> }
              @if (o.commissionPercent !== null) { <div class="flex justify-between"><dt>{{ 'BOOKING.COMMISSION' | translate }}</dt><dd class="tabular-nums">{{ o.commissionPercent }} %</dd></div> }
              <div class="flex justify-between"><dt>{{ 'BOOKING.REFUNDED' | translate }}</dt><dd class="tabular-nums">{{ o.refundedAmount | mad }}</dd></div>
            </dl>
            @if (o.refunds?.length) {
              <ul class="mt-3 space-y-2 border-t border-border pt-3 text-sm">
                @for (r of o.refunds; track r.id) {
                  <li><span class="font-semibold tabular-nums">{{ r.amount | mad }}</span> · {{ r.at | when }} @if (r.reason) { <p class="text-muted-foreground">“{{ r.reason }}”</p> }</li>
                }
              </ul>
            }
            @if (o.paymentId && access.can('PAYMENTS_VIEW')) {
              <a class="mt-3 inline-block text-sm font-semibold text-primary hover:underline" [routerLink]="['/payments', o.paymentId]">{{ 'BOOKING.OPEN_PAYMENT' | translate }}</a>
            }
            @if (o.cancellationReason) {
              <p class="mt-3 text-sm"><span class="font-medium">{{ 'BOOKING.CANCELLED_BECAUSE' | translate: { by: ('BY_ROLE.' + (o.cancelledBy || 'SYSTEM') | translate) } }}</span> {{ o.cancellationReason }}</p>
            }
          </section>
          <section class="card">
            <app-history [items]="o.statusHistory" prefix="ORDER_STATUS." />
          </section>
        </div>
      </div>

      @switch (dialog()) {
        @case ('cancel') {
          <app-reason-dialog title="ORDER.CANCEL_TITLE" text="ORDER.CANCEL_TEXT" [params]="{ total: (o.total | mad) }" action="ORDER.CANCEL" [needsReason]="true" [danger]="true" [ready]="cancelValid()" [busy]="busy()" (confirm)="cancel($event)" (cancel)="dialog.set(null)">
            <label class="label mt-4" for="ramount">{{ 'ORDER.CANCEL_REFUND' | translate }}</label>
            <input id="ramount" class="input" inputmode="decimal" [ngModel]="amount()" (ngModelChange)="amount.set($event)" />
            <p class="hint">{{ 'ORDER.CANCEL_REFUND_HINT' | translate }}</p>
            @if (amountError()) { <p class="field-error">{{ amountError() }}</p> }
          </app-reason-dialog>
        }
        @case ('refund') {
          <app-reason-dialog title="ORDER.REFUND_TITLE" text="BOOKING.REFUND_TEXT" [params]="{ left: (left() | mad) }" action="ORDER.REFUND" [needsReason]="true" [ready]="refundValid()" [busy]="busy()" (confirm)="refund($event)" (cancel)="dialog.set(null)">
            <label class="label mt-4" for="amount">{{ 'BOOKING.REFUND_AMOUNT' | translate }}</label>
            <input id="amount" class="input" inputmode="decimal" [ngModel]="amount()" (ngModelChange)="amount.set($event)" />
            @if (amountError()) { <p class="field-error">{{ amountError() }}</p> }
          </app-reason-dialog>
        }
      }
    } @else if (missing()) {
      <app-state kind="empty" message="ORDER.NOT_FOUND" />
    } @else if (res.error()) {
      <app-state kind="error" (retry)="res.reload()" />
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class OrderPage {
  protected readonly access = inject(Access);
  private readonly operations = inject(OperationsService);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();

  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.operations.order(params) });
  protected readonly o = linkedSignal<AdminOrder | null>(() => valueOf(this.res) ?? null);
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
  protected readonly left = computed(() => {
    const o = this.o();
    return o && o.paidAt ? Math.max(0, o.total - o.refundedAmount) : 0;
  });
  protected readonly canCancel = computed(() => this.o()?.status === 'TO_SHIP' && this.access.can('ORDERS_CANCEL'));
  protected readonly canRefund = computed(() => {
    const o = this.o();
    return !!o && REFUNDABLE_ORDER.includes(o.status) && this.left() > 0 && this.access.can('ORDERS_REFUND');
  });

  protected readonly statusClasses = orderStatusClasses;
  protected readonly paymentClasses = paymentStatusClasses;
  protected readonly shipmentClasses = shipmentStatusClasses;
  protected readonly fullName = fullName;
  protected readonly dialog = signal<'cancel' | 'refund' | null>(null);
  protected readonly busy = signal(false);
  protected readonly amount = signal('');
  protected readonly amountError = signal('');
  protected readonly refundValid = computed(() => {
    const c = toCentimes(this.amount());
    return c !== null && c >= 1 && c <= this.left();
  });
  /** Empty means everything; otherwise an amount up to what was paid. */
  protected readonly cancelValid = computed(() => {
    if (!this.amount().trim()) return true;
    const c = toCentimes(this.amount());
    return c !== null && c >= 0 && c <= this.left();
  });

  protected openCancel(): void {
    this.amount.set('');
    this.amountError.set('');
    this.dialog.set('cancel');
  }

  protected openRefund(): void {
    this.amount.set(fromCentimes(this.left()));
    this.amountError.set('');
    this.dialog.set('refund');
  }

  protected cancel(reason: string): void {
    const amount = this.amount().trim() ? toCentimes(this.amount()) : null;
    this.run(this.operations.cancelOrder(this.id(), reason, amount), 'ORDER.CANCELLED');
  }

  protected refund(reason: string): void {
    const amount = toCentimes(this.amount());
    if (amount === null) return;
    this.run(this.operations.refundOrder(this.id(), amount, reason), 'BOOKING.REFUNDED_OK');
  }

  private run(request: ReturnType<OperationsService['order']>, done: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.amountError.set('');
    request.subscribe({
      next: (o) => {
        this.busy.set(false);
        this.dialog.set(null);
        this.o.set(o);
        this.toasts.success(done);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        const fields = fieldErrors(e);
        const amountError = fields['amount'] ?? fields['refundAmount'];
        if (amountError) {
          this.amountError.set(amountError);
          return;
        }
        this.dialog.set(null);
        this.toasts.error(errorKey(e, { ORDER_INVALID_STATUS: 'ORDER.ERROR_STATUS', ORDER_NOT_REFUNDABLE: 'BOOKING.ERROR_NOT_REFUNDABLE' }));
        this.res.reload();
      },
    });
  }
}
