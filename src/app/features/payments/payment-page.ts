import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { MoneyService } from '@core/services/money.service';
import { Icon } from '@shared/ui/icon';
import { MadPipe, ReasonPipe, WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { valueOf } from '@shared/utils/resource';
import { paymentStatusClasses } from '@shared/utils/status-styles';

/** One payment, read only: refunds are made from the booking or the order. */
@Component({
  selector: 'app-payment-page',
  imports: [RouterLink, TranslatePipe, Icon, MadPipe, ReasonPipe, WhenPipe, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/payments" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'PAYMENTS.TITLE' | translate }}</a>
    @if (p(); as p) {
      <h1 class="page-title mt-2 flex flex-wrap items-center gap-2">
        {{ p.amount | mad }}
        <app-badge [tone]="statusClasses(p.status)">{{ 'PAYMENT_STATUS.' + p.status | translate }}</app-badge>
      </h1>
      <p class="mt-1 text-sm text-muted-foreground">{{ 'PURPOSE.' + p.purpose | translate }} · {{ p.createdAt | when }}</p>
      <div class="mt-6 grid gap-6 lg:grid-cols-2">
        <section class="card">
          <h2 class="section-title">{{ 'PAYMENT.DETAILS' | translate }}</h2>
          <dl class="mt-3 space-y-2 text-sm">
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYMENT.PROVIDER' | translate }}</dt><dd>{{ p.provider }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYMENT.INTENT' | translate }}</dt><dd class="break-all font-mono text-xs">{{ p.providerIntentId || '–' }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYMENT.CAPTURE' | translate }}</dt><dd>{{ 'CAPTURE.' + p.captureMethod | translate }}</dd></div>
            @if (p.captureBefore) { <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYMENT.CAPTURE_BEFORE' | translate }}</dt><dd>{{ p.captureBefore | when }}</dd></div> }
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYMENT.STARTED_AT' | translate }}</dt><dd>{{ p.createdAt | when }}</dd></div>
            @if (p.capturedAt) { <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYMENT.CAPTURED_AT' | translate }}</dt><dd>{{ p.capturedAt | when }}</dd></div> }
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYMENT.CAPTURED' | translate }}</dt><dd class="tabular-nums">{{ p.amountCaptured | mad }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYMENT.REFUNDED' | translate }}</dt><dd class="tabular-nums">{{ p.amountRefunded | mad }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYMENT.REFUNDABLE' | translate }}</dt><dd class="tabular-nums">{{ p.refundable | mad }}</dd></div>
            @if (p.fee) { <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYMENT.FEE' | translate }}</dt><dd class="text-end tabular-nums">{{ p.fee.amount | mad: p.fee.currency }}@if (p.fee.exchangeRate) { <span class="block text-xs text-muted-foreground">{{ 'PAYMENT.FEE_RATE' | translate: { rate: p.fee.exchangeRate } }}</span> }</dd></div> }
            @if (p.failureReason) { <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYMENT.FAILURE' | translate }}</dt><dd>{{ p.failureReason | reason }}</dd></div> }
          </dl>
          @if (p.clientId && access.can('ACCOUNTS_VIEW')) {
            <a class="me-4 mt-4 inline-block text-sm font-semibold text-primary hover:underline" [routerLink]="['/accounts', 'clients', p.clientId]">{{ 'PAYMENT.OPEN_CLIENT' | translate }}</a>
          }
          @if (p.purpose === 'BOOKING' && access.can('BOOKINGS_VIEW')) {
            <a class="mt-4 inline-block text-sm font-semibold text-primary hover:underline" [routerLink]="['/bookings', p.purposeId]">{{ 'PAYMENT.OPEN_BOOKING' | translate }}</a>
          }
          @if (p.purpose === 'ORDER' && access.can('ORDERS_VIEW')) {
            <a class="mt-4 inline-block text-sm font-semibold text-primary hover:underline" routerLink="/orders" [queryParams]="{ checkoutId: p.purposeId }">{{ 'PAYMENT.OPEN_ORDERS' | translate }}</a>
          }
        </section>
        <section class="card">
          <h2 class="section-title">{{ 'PAYMENT.REFUNDS' | translate }}</h2>
          @if (!p.refunds.length) {
            <p class="mt-2 text-sm text-muted-foreground">{{ 'PAYMENT.NO_REFUNDS' | translate }}</p>
          } @else {
            <ul class="mt-3 space-y-2 text-sm">
              @for (r of p.refunds; track r.id) {
                <li><span class="font-semibold tabular-nums">{{ r.amount | mad }}</span> · {{ r.at | when }} @if (r.reason) { <p class="text-muted-foreground">“{{ r.reason | reason }}”</p> }</li>
              }
            </ul>
          }
        </section>
      </div>
    } @else if (missing()) {
      <app-state kind="empty" message="PAYMENT.NOT_FOUND" />
    } @else if (res.error()) {
      <app-state kind="error" (retry)="res.reload()" />
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class PaymentPage {
  protected readonly access = inject(Access);
  private readonly money = inject(MoneyService);

  readonly id = input.required<string>();

  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.money.payment(params) });
  protected readonly p = computed(() => valueOf(this.res) ?? null);
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
  protected readonly statusClasses = paymentStatusClasses;
}
