import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { ACTIVE_BOOKING, AdminBooking, REFUNDABLE_BOOKING } from '@core/models/admin';
import { OperationsService } from '@core/services/operations.service';
import { History } from '@shared/ui/history';
import { Icon } from '@shared/ui/icon';
import { DurationPipe, MadPipe, ReasonPipe, SayPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { addressLines, fromCentimes, toCentimes } from '@shared/utils/format';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';
import { bookingStatusClasses, paymentStatusClasses } from '@shared/utils/status-styles';

/**
 * One booking: what, when, who, the money and its history. Staff cancel an active booking (with
 * a reason, always refunded in full) or refund part of a closed one that was charged.
 */
@Component({
  selector: 'app-booking-page',
  imports: [FormsModule, RouterLink, TranslatePipe, History, Icon, DurationPipe, MadPipe, WhenPipe, ReasonDialog, StateView, StatusBadge, ReasonPipe, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/bookings" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'BOOKINGS.TITLE' | translate }}</a>
    @if (b(); as b) {
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="page-title flex flex-wrap items-center gap-2">
            {{ b.reference }}
            <app-badge [tone]="statusClasses(b.status)">{{ 'BOOKING_STATUS.' + b.status | translate }}</app-badge>
          </h1>
          <p class="mt-1 text-sm text-muted-foreground">{{ 'OFFERING.' + b.offeringType | translate }} · @if (offering(); as link) { <a class="font-semibold text-primary hover:underline" [routerLink]="link">{{ b.snapshot.title }}</a> } @else { {{ b.snapshot.title }} }</p>
        </div>
        <div class="flex flex-wrap gap-2">
          @if (canCancel()) {
            <button type="button" class="btn-danger" (click)="dialog.set('cancel')">{{ 'BOOKING.CANCEL' | translate }}</button>
          }
          @if (canRefund()) {
            <button type="button" class="btn-secondary" (click)="openRefund()">{{ 'BOOKING.REFUND' | translate }}</button>
          }
        </div>
      </div>

      <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div class="space-y-6 lg:col-span-2">
          <section class="card">
            <h2 class="section-title">{{ 'BOOKING.DETAILS' | translate }}</h2>
            <dl class="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <div><dt class="text-muted-foreground">{{ 'BOOKING.START' | translate }}</dt><dd class="font-medium">{{ b.startAt | when: b.timezone }}</dd></div>
              <div><dt class="text-muted-foreground">{{ 'BOOKING.END' | translate }}</dt><dd class="font-medium">{{ b.endAt | when: b.timezone }}</dd></div>
              <div><dt class="text-muted-foreground">{{ 'BOOKING.PARTICIPANTS' | translate }}</dt><dd class="font-medium">{{ b.participants }}</dd></div>
              @if (b.hours) { <div><dt class="text-muted-foreground">{{ 'BOOKING.HOURS' | translate }}</dt><dd class="font-medium">{{ b.hours }}</dd></div> }
              <div><dt class="text-muted-foreground">{{ 'BOOKING.UNIT_PRICE' | translate }}</dt><dd class="font-medium">{{ b.snapshot.unitPrice | mad }} / {{ 'UNIT.' + b.snapshot.unit | translate }}</dd></div>
              @if (b.snapshot.durationMinutes) {
                <div><dt class="text-muted-foreground">{{ 'BOOKING.DURATION' | translate }}</dt><dd class="font-medium">{{ b.snapshot.durationMinutes | duration }}</dd></div>
              }
              @if (b.snapshot.meetingAddress; as a) {
                <div>
                  <dt class="text-muted-foreground">{{ 'BOOKING.MEETING' | translate }}</dt>
                  <dd class="font-medium">@for (line of addressLines(a); track $index) { <span class="block">{{ line }}</span> }</dd>
                </div>
              } @else if (b.snapshot.meetingPoint || b.snapshot.city) {
                <div><dt class="text-muted-foreground">{{ 'BOOKING.MEETING' | translate }}</dt><dd class="font-medium">{{ b.snapshot.meetingPoint }}{{ b.snapshot.city ? ' · ' + b.snapshot.city : '' }}</dd></div>
              }
              <div><dt class="text-muted-foreground">{{ 'BOOKING.BOOKED' | translate }}</dt><dd class="font-medium">{{ b.createdAt | when }}</dd></div>
              @if (b.paymentDueBy && b.status === 'PENDING_PAYMENT') {
                <div><dt class="text-muted-foreground">{{ 'BOOKING.PAY_BY' | translate }}</dt><dd class="font-medium">{{ b.paymentDueBy | when }}</dd></div>
              }
              @if (b.confirmBy && b.status === 'AWAITING_CONFIRMATION') {
                <div><dt class="text-muted-foreground">{{ 'BOOKING.CONFIRM_BY' | translate }}</dt><dd class="font-medium">{{ b.confirmBy | when }}</dd></div>
              }
            </dl>
            @if (b.message) {
              <p class="mt-4 rounded-lg bg-muted px-3 py-2 text-sm"><span class="font-medium">{{ 'BOOKING.MESSAGE' | translate }}</span> “{{ b.message }}”</p>
            }
            @if (b.rejectionReason) {
              <p class="mt-3 text-sm"><span class="font-medium">{{ 'BOOKING.REJECTED_BECAUSE' | translate }}</span> {{ b.rejectionReason }}</p>
            }
            @if (b.cancellationReason) {
              <p class="mt-3 text-sm"><span class="font-medium">{{ 'BOOKING.CANCELLED_BECAUSE' | translate: { by: ('BY_ROLE.' + (b.cancelledBy || 'SYSTEM') | translate) } }}</span> {{ b.cancellationReason | reason }}</p>
            }
          </section>

          <section class="card grid gap-6 sm:grid-cols-2">
            <div>
              <h2 class="section-title">{{ 'BOOKINGS.COL_CLIENT' | translate }}</h2>
              <p class="mt-2 font-medium">{{ b.client.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</p>
              <p class="text-sm text-muted-foreground">{{ b.client.email }}</p>
              @if (access.can('ACCOUNTS_VIEW')) {
                <a class="mt-2 inline-block text-sm font-semibold text-primary hover:underline" [routerLink]="['/accounts', 'clients', b.client.profileId]">{{ 'COMMON.OPEN_ACCOUNT' | translate }}</a>
              }
            </div>
            <div>
              <h2 class="section-title">{{ 'ROLES.' + b.providerType | translate }}</h2>
              <p class="mt-2 font-medium">{{ b.provider.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</p>
              <p class="text-sm text-muted-foreground">{{ b.provider.email }}</p>
              @if (access.can('ACCOUNTS_VIEW')) {
                <a class="mt-2 inline-block text-sm font-semibold text-primary hover:underline" [routerLink]="['/accounts', b.providerType === 'GUIDE' ? 'guides' : 'artisans', b.provider.profileId]">{{ 'COMMON.OPEN_ACCOUNT' | translate }}</a>
              }
            </div>
          </section>
        </div>

        <div class="space-y-6">
          <section class="card">
            <h2 class="section-title">{{ 'BOOKING.MONEY' | translate }}</h2>
            <dl class="mt-3 space-y-2 text-sm">
              <div class="flex justify-between"><dt>{{ 'BOOKING.AMOUNT' | translate }}</dt><dd class="font-semibold tabular-nums">{{ b.amount | mad }}</dd></div>
              @if (b.commissionPercent !== null) {
                <div class="flex justify-between"><dt>{{ 'BOOKING.COMMISSION' | translate }}</dt><dd class="tabular-nums">{{ b.commissionPercent }} %</dd></div>
              }
              @if (b.refundAmount !== null) {
                <div class="flex justify-between"><dt>{{ 'BOOKING.REFUNDED' | translate }}</dt><dd class="tabular-nums">{{ b.refundAmount | mad }}</dd></div>
              }
            </dl>
            @if (b.payment; as p) {
              <div class="mt-4 border-t border-border pt-4 text-sm">
                <p class="flex items-center justify-between">
                  <span>{{ 'BOOKING.PAYMENT' | translate }}</span>
                  <app-badge [tone]="paymentClasses(p.status)">{{ 'PAYMENT_STATUS.' + p.status | translate }}</app-badge>
                </p>
                <dl class="mt-2 space-y-1 text-muted-foreground">
                  <div class="flex justify-between"><dt>{{ 'PAYMENT.CAPTURED' | translate }}</dt><dd class="tabular-nums">{{ p.amountCaptured | mad }}</dd></div>
                  <div class="flex justify-between"><dt>{{ 'PAYMENT.REFUNDED' | translate }}</dt><dd class="tabular-nums">{{ p.amountRefunded | mad }}</dd></div>
                  @if (p.captureBefore && p.status === 'AUTHORIZED') {
                    <div class="flex justify-between"><dt>{{ 'PAYMENT.CAPTURE_BEFORE' | translate }}</dt><dd>{{ p.captureBefore | when }}</dd></div>
                  }
                </dl>
                @if (access.can('PAYMENTS_VIEW')) {
                  <a class="mt-2 inline-block font-semibold text-primary hover:underline" [routerLink]="['/payments', p.id]">{{ 'BOOKING.OPEN_PAYMENT' | translate }}</a>
                }
              </div>
            } @else {
              <p class="mt-4 text-sm text-muted-foreground">{{ 'BOOKING.NO_PAYMENT' | translate }}</p>
            }
          </section>
          <section class="card">
            <app-history [items]="b.statusHistory" prefix="BOOKING_STATUS." />
          </section>
        </div>
      </div>

      @switch (dialog()) {
        @case ('cancel') {
          <app-reason-dialog title="BOOKING.CANCEL_TITLE" text="BOOKING.CANCEL_TEXT" action="BOOKING.CANCEL" hint="BOOKING.CANCEL_HINT" [needsReason]="true" [danger]="true" [busy]="busy()" (confirm)="cancel($event)" (cancel)="dialog.set(null)" />
        }
        @case ('refund') {
          <app-reason-dialog title="BOOKING.REFUND_TITLE" text="BOOKING.REFUND_TEXT" [params]="{ left: (left() | mad) }" action="BOOKING.REFUND" hint="BOOKING.REFUND_HINT" [needsReason]="true" [ready]="refundValid()" [busy]="busy()" (confirm)="refund($event)" (cancel)="dialog.set(null)">
            <label class="label mt-4" for="amount">{{ 'BOOKING.REFUND_AMOUNT' | translate }}</label>
            <input id="amount" class="input" inputmode="decimal" [ngModel]="amount()" (ngModelChange)="amount.set($event)" />
            @if (amountError()) { <p class="field-error">{{ amountError() | say }}</p> }
          </app-reason-dialog>
        }
      }
    } @else if (missing()) {
      <app-state kind="empty" message="BOOKING.NOT_FOUND" />
    } @else if (res.error()) {
      <app-state kind="error" (retry)="res.reload()" />
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class BookingPage {
  protected readonly access = inject(Access);
  private readonly operations = inject(OperationsService);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();

  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.operations.booking(params) });
  protected readonly b = linkedSignal<AdminBooking | null>(() => valueOf(this.res) ?? null);
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
  /** The page of what was booked, where the member may open it. */
  protected readonly offering = computed(() => {
    const b = this.b();
    if (!b) return null;
    if (b.offeringType === 'GUIDE') return this.access.can('ACCOUNTS_VIEW') ? ['/accounts', 'guides', b.offeringId] : null;
    return this.access.can('CATALOG_VIEW') ? [b.offeringType === 'WORKSHOP' ? '/products' : '/experiences', b.offeringId] : null;
  });
  protected readonly addressLines = addressLines;
  /** What may still be refunded: captured less refunded. */
  protected readonly left = computed(() => {
    const p = this.b()?.payment;
    return p ? Math.max(0, p.amountCaptured - p.amountRefunded) : 0;
  });
  protected readonly canCancel = computed(() => {
    const b = this.b();
    return !!b && ACTIVE_BOOKING.includes(b.status) && this.access.can('BOOKINGS_CANCEL');
  });
  protected readonly canRefund = computed(() => {
    const b = this.b();
    return !!b && REFUNDABLE_BOOKING.includes(b.status) && this.left() > 0 && this.access.can('BOOKINGS_REFUND');
  });

  protected readonly statusClasses = bookingStatusClasses;
  protected readonly paymentClasses = paymentStatusClasses;
  protected readonly dialog = signal<'cancel' | 'refund' | null>(null);
  protected readonly busy = signal(false);
  protected readonly amount = signal('');
  protected readonly amountError = signal<Message>('');
  protected readonly refundValid = computed(() => {
    const c = toCentimes(this.amount());
    return c !== null && c >= 1 && c <= this.left();
  });

  protected openRefund(): void {
    this.amount.set(fromCentimes(this.left()));
    this.amountError.set('');
    this.dialog.set('refund');
  }

  protected cancel(reason: string): void {
    this.run(this.operations.cancelBooking(this.id(), reason), 'BOOKING.CANCELLED');
  }

  protected refund(reason: string): void {
    const amount = toCentimes(this.amount());
    if (amount === null) return;
    // On a refund, CONFLICT comes after the money moved: never say "try again".
    this.run(this.operations.refundBooking(this.id(), amount, reason), 'BOOKING.REFUNDED_OK', { CONFLICT: 'BOOKING.ERROR_REFUND_CONFLICT' });
  }

  private run(request: ReturnType<OperationsService['booking']>, done: string, errors: Record<string, string> = {}): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.amountError.set('');
    request.subscribe({
      next: (b) => {
        this.busy.set(false);
        this.dialog.set(null);
        this.b.set(b);
        this.toasts.success(done);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        const amountError = fieldErrors(e)['amount'];
        if (amountError) {
          this.amountError.set(amountError);
          return;
        }
        this.dialog.set(null);
        this.toasts.error(errorKey(e, { ...errors, BOOKING_INVALID_STATUS: 'BOOKING.ERROR_STATUS', BOOKING_NOT_REFUNDABLE: 'BOOKING.ERROR_NOT_REFUNDABLE' }));
        this.res.reload();
      },
    });
  }
}
