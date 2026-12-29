import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { of } from 'rxjs';
import { Access } from '@core/auth/access';
import { BENEFICIARY_TYPES, Due, EARNING_STATUSES, Earning } from '@core/models/admin';
import { MoneyService } from '@core/services/money.service';
import { FilterChip } from '@shared/ui/filter-chip';
import { Pager } from '@shared/ui/pager';
import { DayPipe, MadPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { TableRoles } from '@shared/ui/table-roles';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { valueOf } from '@shared/utils/resource';
import { earningStatusClasses } from '@shared/utils/status-styles';

/**
 * What artisans and guides earn. "Due" is who is owed what now (released, not yet in a payout),
 * with a payout to start for one person; "Ledger" is every earning line.
 */
@Component({
  selector: 'app-earnings-page',
  imports: [FormsModule, RouterLink, TranslatePipe, FilterChip, Pager, DayPipe, MadPipe, ReasonDialog, StateView, StatusBadge, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'EARNINGS.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'EARNINGS.SUBTITLE' | translate }}</p>

    <nav class="mt-5 flex gap-1 border-b border-border">
      <button type="button" class="tab" [class.tab-active]="tab() === 'due'" (click)="set({ tab: '', beneficiaryId: '', payoutId: '' })">{{ 'EARNINGS.TAB_DUE' | translate }}</button>
      <button type="button" class="tab" [class.tab-active]="tab() === 'ledger'" (click)="set({ tab: 'ledger' })">{{ 'EARNINGS.TAB_LEDGER' | translate }}</button>
    </nav>

    @if (tab() === 'due') {
      <div class="mt-4">
        @if (due.isLoading()) {
          <app-state kind="loading" />
        } @else if (due.error()) {
          <app-state kind="error" (retry)="due.reload()" />
        } @else if (!dues().length) {
          <app-state kind="empty" message="EARNINGS.NOTHING_DUE" />
        } @else {
          <p class="mb-3 text-sm text-muted-foreground">{{ 'EARNINGS.DUE_TOTAL' | translate: { total: (dueTotal() | mad), count: dues().length } }}</p>
          <div class="table-card">
            <table class="table @max-2xl:table-stack">
              <thead>
                <tr>
                  <th>{{ 'EARNINGS.COL_WHO' | translate }}</th>
                  <th class="text-end">{{ 'EARNINGS.COL_LINES' | translate }}</th>
                  <th class="text-end">{{ 'EARNINGS.COL_DUE' | translate }}</th>
                  <th>{{ 'EARNINGS.COL_ACCOUNT' | translate }}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (d of dues(); track d.beneficiaryId) {
                  <tr>
                    <td class="cell-title">
                      <a class="font-semibold hover:text-primary" [routerLink]="['/accounts', d.beneficiaryType === 'GUIDE' ? 'guides' : 'artisans', d.beneficiaryId]">{{ d.beneficiaryName || ('COMMON.CLOSED_ACCOUNT' | translate) }}</a>
                      <p class="text-xs text-muted-foreground">{{ 'ROLES.' + d.beneficiaryType | translate }}</p>
                    </td>
                    <td [attr.data-label]="'EARNINGS.COL_LINES' | translate" class="text-end tabular-nums">{{ d.earnings }}</td>
                    <td [attr.data-label]="'EARNINGS.COL_DUE' | translate" class="whitespace-nowrap text-end font-semibold tabular-nums" [class.text-red-700]="d.amount < 0">{{ d.amount | mad }}</td>
                    <td [attr.data-label]="'EARNINGS.COL_ACCOUNT' | translate" class="text-sm">{{ (d.hasAccount ? 'EARNINGS.HAS_ACCOUNT' : 'EARNINGS.NO_ACCOUNT') | translate }}</td>
                    <td class="text-end">
                      @if (access.can('PAYOUTS_MANAGE') && d.amount > 0 && d.hasAccount) {
                        <button type="button" class="btn-secondary" [disabled]="paying() === d.beneficiaryId" (click)="asking.set(d)">{{ 'EARNINGS.PAY' | translate }}</button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <p class="hint mt-3">{{ 'EARNINGS.DUE_HINT' | translate }}</p>
          @if (asking(); as d) {
            <app-reason-dialog
              title="EARNINGS.PAY_TITLE"
              text="EARNINGS.PAY_TEXT"
              [params]="{ amount: (d.amount | mad), name: d.beneficiaryName || ('COMMON.CLOSED_ACCOUNT' | translate) }"
              action="EARNINGS.PAY"
              [busy]="!!paying()"
              (confirm)="pay(d)"
              (cancel)="asking.set(null)"
            />
          }
        }
      </div>
    } @else {
      <div class="mt-4 flex flex-wrap items-center gap-2">
        <select class="input w-auto" [ngModel]="status() ?? ''" (ngModelChange)="set({ status: $event })" [attr.aria-label]="'ORDERS.COL_STATUS' | translate">
          <option value="">{{ 'BOOKINGS.ALL_STATUSES' | translate }}</option>
          @for (s of statuses; track s) { <option [value]="s">{{ 'EARNING_STATUS.' + s | translate }}</option> }
        </select>
        <select class="input w-auto" [ngModel]="beneficiaryType() ?? ''" (ngModelChange)="set({ beneficiaryType: $event })" [attr.aria-label]="'EARNINGS.COL_WHO' | translate">
          <option value="">{{ 'EARNINGS.EVERYONE' | translate }}</option>
          @for (t of types; track t) { <option [value]="t">{{ 'ROLES.' + t | translate }}</option> }
        </select>
        @if (beneficiaryId()) { <app-filter-chip label="EARNINGS.FILTER_PERSON" [value]="beneficiaryId()!" (clear)="set({ beneficiaryId: '' })" /> }
        @if (payoutId()) { <app-filter-chip label="EARNINGS.FILTER_PAYOUT" [value]="payoutId()!" (clear)="set({ payoutId: '' })" /> }
      </div>
      <div class="mt-4">
        @if (ledger.loading()) {
          <app-state kind="loading" />
        } @else if (ledger.error()) {
          <app-state kind="error" [message]="ledger.error()" (retry)="ledger.reload()" />
        } @else if (!ledger.items().length) {
          <app-state kind="empty" message="EARNINGS.EMPTY" />
        } @else {
          <div class="table-card">
            <table class="table @max-3xl:table-stack">
              <thead>
                <tr>
                  <th>{{ 'EARNINGS.COL_SOURCE' | translate }}</th>
                  <th class="text-end">{{ 'EARNINGS.COL_GROSS' | translate }}</th>
                  <th class="text-end">{{ 'EARNINGS.COL_COMMISSION' | translate }}</th>
                  <th class="text-end">{{ 'EARNINGS.COL_NET' | translate }}</th>
                  <th>{{ 'EARNINGS.COL_RELEASE' | translate }}</th>
                  <th>{{ 'ORDERS.COL_STATUS' | translate }}</th>
                </tr>
              </thead>
              <tbody>
                @for (e of ledger.items(); track e.id) {
                  <tr>
                    <td class="cell-title text-sm">
                      @if (e.reservationId) { <a class="font-semibold hover:text-primary" [routerLink]="['/bookings', e.reservationId]">{{ e.reference || ('SOURCE.' + e.sourceType | translate) }}</a> }
                      @else if (e.orderId) { <a class="font-semibold hover:text-primary" [routerLink]="['/orders', e.orderId]">{{ e.reference || ('SOURCE.' + e.sourceType | translate) }}</a> }
                      @else { <span class="font-semibold">{{ e.reference || ('SOURCE.' + e.sourceType | translate) }}</span> }
                      <p class="text-xs text-muted-foreground">{{ 'SOURCE.' + e.sourceType | translate }} · {{ 'ROLES.' + e.beneficiaryType | translate }} · {{ e.createdAt | day }}</p>
                    </td>
                    <td [attr.data-label]="'EARNINGS.COL_GROSS' | translate" class="whitespace-nowrap text-end text-sm tabular-nums">{{ e.gross | mad }}</td>
                    <td [attr.data-label]="'EARNINGS.COL_COMMISSION' | translate" class="whitespace-nowrap text-end text-sm tabular-nums">{{ e.commission | mad }} <span class="text-xs text-muted-foreground">({{ e.commissionPercent }} %)</span></td>
                    <td [attr.data-label]="'EARNINGS.COL_NET' | translate" class="whitespace-nowrap text-end text-sm font-semibold tabular-nums" [class.text-red-700]="e.net < 0">{{ e.net | mad }}</td>
                    <td [attr.data-label]="'EARNINGS.COL_RELEASE' | translate" class="whitespace-nowrap text-sm">{{ e.status === 'HELD' ? (e.holdUntil | day) : e.releasedAt ? (e.releasedAt | day) : '–' }}</td>
                    <td class="cell-status">
                      <app-badge [tone]="statusClasses(e.status)">{{ 'EARNING_STATUS.' + e.status | translate }}</app-badge>
                      @if (e.payoutId && access.can('PAYOUTS_VIEW')) { <a class="ms-2 text-xs text-primary hover:underline" [routerLink]="['/payouts', e.payoutId]">{{ 'EARNINGS.PAYOUT' | translate }}</a> }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [meta]="ledger.meta()" (go)="ledger.load($event)" />
        }
      </div>
    }
  `,
})
export class EarningsPage {
  protected readonly access = inject(Access);
  private readonly money = inject(MoneyService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  /** `?tab=ledger`; filters of the ledger. */
  readonly tabParam = input<string>(undefined, { alias: 'tab' });
  readonly status = input<string>();
  readonly beneficiaryType = input<string>();
  readonly beneficiaryId = input<string>();
  readonly payoutId = input<string>();

  /** A person's page links here with their id: show their lines. */
  protected readonly tab = computed(() => (this.tabParam() === 'ledger' || this.beneficiaryId() || this.payoutId() ? 'ledger' : 'due'));
  protected readonly due = rxResource({ params: () => this.tab(), stream: ({ params }) => (params === 'due' ? this.money.due() : of([] as Due[])) });
  protected readonly dues = computed(() => valueOf(this.due) ?? []);
  protected readonly dueTotal = computed(() => this.dues().reduce((sum, d) => sum + Math.max(0, d.amount), 0));
  protected readonly ledger = new PagedList<Earning>(
    (q) => this.money.earnings(q),
    () => ({ status: this.status(), beneficiaryType: this.beneficiaryType(), beneficiaryId: this.beneficiaryId(), payoutId: this.payoutId() }),
  );
  protected readonly statuses = EARNING_STATUSES;
  protected readonly types = BENEFICIARY_TYPES;
  protected readonly statusClasses = earningStatusClasses;
  protected readonly asking = signal<Due | null>(null);
  protected readonly paying = signal<string | null>(null);

  constructor() {
    effect(() => {
      const tab = this.tab();
      this.status();
      this.beneficiaryType();
      this.beneficiaryId();
      this.payoutId();
      untracked(() => {
        if (tab === 'ledger') this.ledger.load();
      });
    });
  }

  protected set(change: Record<string, string>): void {
    setQuery(this.router, change);
  }

  protected pay(d: Due): void {
    if (this.paying()) return;
    this.paying.set(d.beneficiaryId);
    this.money.pay(d.beneficiaryType, d.beneficiaryId).subscribe({
      next: (payout) => {
        this.paying.set(null);
        this.toasts.success('EARNINGS.PAYOUT_CREATED');
        void this.router.navigate(['/payouts', payout.id]);
      },
      error: (e: unknown) => {
        this.paying.set(null);
        this.asking.set(null);
        this.toasts.error(errorKey(e, { PAYOUT_ACCOUNT_MISSING: 'PAYOUTS.ERROR_NO_ACCOUNT', PAYOUT_NOTHING_DUE: 'PAYOUTS.ERROR_NOTHING_DUE' }));
        this.due.reload();
      },
    });
  }
}
