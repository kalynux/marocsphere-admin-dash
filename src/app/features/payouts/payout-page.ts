import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { Payout } from '@core/models/admin';
import { MoneyService } from '@core/services/money.service';
import { CopyButton } from '@shared/ui/copy-button';
import { Icon } from '@shared/ui/icon';
import { MadPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { fromCentimes } from '@shared/utils/format';
import { valueOf } from '@shared/utils/resource';
import { paymentStatusClasses } from '@shared/utils/status-styles';

/**
 * One payout: whom to pay, how much, to which account, with which reference. After the transfer,
 * staff mark it paid with the bank's reference, or failed with a reason (its earnings go back to
 * the next payout).
 */
@Component({
  selector: 'app-payout-page',
  imports: [FormsModule, RouterLink, TranslatePipe, CopyButton, Icon, MadPipe, WhenPipe, ReasonDialog, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/payouts" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'PAYOUTS.TITLE' | translate }}</a>
    @if (p(); as p) {
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="page-title flex flex-wrap items-center gap-2">
            <span class="font-mono">{{ p.reference }}</span>
            <app-badge [tone]="statusClasses(p.status)">{{ 'PAYOUT_STATUS.' + p.status | translate }}</app-badge>
          </h1>
          <p class="mt-1 text-sm text-muted-foreground">
            @if (access.can('ACCOUNTS_VIEW')) { <a class="font-semibold text-primary hover:underline" [routerLink]="['/accounts', p.beneficiaryType === 'GUIDE' ? 'guides' : 'artisans', p.beneficiaryId]">{{ p.beneficiaryName || ('COMMON.CLOSED_ACCOUNT' | translate) }}</a> }
            @else { {{ p.beneficiaryName || ('COMMON.CLOSED_ACCOUNT' | translate) }} }
            · {{ 'ROLES.' + p.beneficiaryType | translate }} · {{ p.createdAt | when }}
          </p>
        </div>
        @if (p.status === 'PENDING' && access.can('PAYOUTS_MANAGE')) {
          <div class="flex flex-wrap gap-2">
            <button type="button" class="btn-primary" (click)="openPaid()">{{ 'PAYOUT.MARK_PAID' | translate }}</button>
            <button type="button" class="btn-secondary" (click)="dialog.set('failed')">{{ 'PAYOUT.MARK_FAILED' | translate }}</button>
          </div>
        }
      </div>
      <div class="mt-6 grid gap-6 lg:grid-cols-2">
        <section class="card">
          <h2 class="section-title">{{ 'PAYOUT.TRANSFER' | translate }}</h2>
          <dl class="mt-3 space-y-2 text-sm">
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYMENTS.COL_AMOUNT' | translate }}</dt><dd class="text-lg font-bold tabular-nums">{{ p.amount | mad }}@if (paying()) { <app-copy label="PAYMENTS.COL_AMOUNT" [value]="plain(p.amount)" /> }</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYOUT.REFERENCE_TO_USE' | translate }}</dt><dd class="font-mono">{{ p.reference }}@if (paying()) { <app-copy label="PAYOUT.REFERENCE_TO_USE" [value]="p.reference" /> }</dd></div>
            @if (p.account; as a) {
              <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYOUT.HOLDER' | translate }}</dt><dd>{{ a.holderName }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYOUT.BANK' | translate }}</dt><dd>{{ a.bankName }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYOUT.RIB' | translate }}</dt><dd class="break-all font-mono">{{ a.masked ? '…' + a.ribLast4 : a.rib }}@if (paying() && !a.masked && a.rib) { <app-copy label="PAYOUT.RIB" [value]="a.rib" /> }</dd></div>
              @if (a.masked) {
                @if (access.can('PAYOUTS_MANAGE')) { <p class="rounded-lg bg-amber-50 px-3 py-2 text-amber-900" role="alert">{{ 'PAYOUT.RIB_UNREADABLE' | translate }}</p> }
                @else { <p class="hint">{{ 'PAYOUT.RIB_MASKED' | translate }}</p> }
              }
            } @else {
              <p class="text-muted-foreground">{{ 'PAYOUT.NO_ACCOUNT' | translate }}</p>
            }
            @if (p.bankReference) { <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYOUT.BANK_REFERENCE' | translate }}</dt><dd class="font-mono">{{ p.bankReference }}</dd></div> }
            @if (p.paidAt) { <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYOUT.PAID_AT' | translate }}</dt><dd>{{ p.paidAt | when }}</dd></div> }
            @if (p.failedAt) { <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYOUT.FAILED_AT' | translate }}</dt><dd>{{ p.failedAt | when }}</dd></div> }
            @if (p.failureReason) { <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PAYOUT.FAILURE' | translate }}</dt><dd>{{ p.failureReason }}</dd></div> }
          </dl>
        </section>
        <section class="card">
          <h2 class="section-title">{{ 'PAYOUT.EARNINGS' | translate }}</h2>
          <p class="mt-2 text-sm text-muted-foreground">{{ 'PAYOUT.EARNINGS_COUNT' | translate: { count: p.earningIds.length } }}</p>
          @if (access.can('EARNINGS_VIEW')) {
            <a class="mt-2 inline-block text-sm font-semibold text-primary hover:underline" routerLink="/earnings" [queryParams]="{ payoutId: p.id }">{{ 'PAYOUT.SEE_EARNINGS' | translate }}</a>
          }
        </section>
      </div>

      @switch (dialog()) {
        @case ('paid') {
          <app-reason-dialog title="PAYOUT.PAID_TITLE" text="PAYOUT.PAID_TEXT" [params]="{ amount: (p.amount | mad) }" action="PAYOUT.MARK_PAID" [ready]="!!bankReference().trim()" [busy]="busy()" (confirm)="markPaid()" (cancel)="dialog.set(null)">
            <label class="label mt-4" for="bankref">{{ 'PAYOUT.BANK_REFERENCE' | translate }}</label>
            <input id="bankref" class="input" maxlength="100" [ngModel]="bankReference()" (ngModelChange)="bankReference.set($event)" />
          </app-reason-dialog>
        }
        @case ('failed') {
          <app-reason-dialog title="PAYOUT.FAILED_TITLE" text="PAYOUT.FAILED_TEXT" action="PAYOUT.MARK_FAILED" hint="PAYOUT.FAILED_HINT" [needsReason]="true" [danger]="true" [busy]="busy()" (confirm)="markFailed($event)" (cancel)="dialog.set(null)" />
        }
      }
    } @else if (missing()) {
      <app-state kind="empty" message="PAYOUT.NOT_FOUND" />
    } @else if (res.error()) {
      <app-state kind="error" (retry)="res.reload()" />
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class PayoutPage {
  protected readonly access = inject(Access);
  private readonly money = inject(MoneyService);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();

  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.money.payout(params) });
  protected readonly p = linkedSignal<Payout | null>(() => valueOf(this.res) ?? null);
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
  /** The transfer is still to be made, by this member: they copy what the bank asks. */
  protected readonly paying = computed(() => this.p()?.status === 'PENDING' && this.access.can('PAYOUTS_MANAGE'));
  protected readonly plain = fromCentimes;
  protected readonly statusClasses = paymentStatusClasses;
  protected readonly dialog = signal<'paid' | 'failed' | null>(null);
  protected readonly busy = signal(false);
  protected readonly bankReference = signal('');

  protected openPaid(): void {
    this.bankReference.set('');
    this.dialog.set('paid');
  }

  protected markPaid(): void {
    this.run(this.money.markPaid(this.id(), this.bankReference().trim()), 'PAYOUT.PAID_OK');
  }

  protected markFailed(reason: string): void {
    this.run(this.money.markFailed(this.id(), reason), 'PAYOUT.FAILED_OK');
  }

  private run(request: ReturnType<MoneyService['payout']>, done: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    request.subscribe({
      next: (p) => {
        this.busy.set(false);
        this.dialog.set(null);
        this.p.set(p);
        this.toasts.success(done);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.dialog.set(null);
        this.toasts.error(errorKey(e, { PAYOUT_INVALID_STATUS: 'PAYOUT.ERROR_STATUS' }));
        this.res.reload();
      },
    });
  }
}
