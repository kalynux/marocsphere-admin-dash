import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Access } from '@core/auth/access';
import { BENEFICIARY_TYPES, PAYOUT_STATUSES, Payout, PayoutRun } from '@core/models/admin';
import { MoneyService } from '@core/services/money.service';
import { FilterChip } from '@shared/ui/filter-chip';
import { Pager } from '@shared/ui/pager';
import { LabelPipe, MadPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { TableRoles } from '@shared/ui/table-roles';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { paymentStatusClasses } from '@shared/utils/status-styles';

/**
 * Transfers to artisans and guides, newest first. "Prepare all" makes a payout for everyone owed
 * something (as the job does on the 1st and the 15th) and says whom it skipped.
 */
@Component({
  selector: 'app-payouts-page',
  imports: [FormsModule, RouterLink, TranslatePipe, FilterChip, Pager, LabelPipe, MadPipe, WhenPipe, ReasonDialog, StateView, StatusBadge, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="page-title">{{ 'PAYOUTS.TITLE' | translate }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ 'PAYOUTS.SUBTITLE' | translate }}</p>
      </div>
      @if (access.can('PAYOUTS_MANAGE')) {
        <button type="button" class="btn-primary" (click)="confirming.set(true)">{{ 'PAYOUTS.RUN' | translate }}</button>
      }
    </div>

    @if (run(); as r) {
      <section class="card mt-5" role="status">
        <div class="flex items-start justify-between gap-3">
          <p class="font-semibold">{{ 'PAYOUTS.RUN_DONE' | translate: { created: r.created.length, skipped: r.skipped.length } }}</p>
          <button type="button" class="btn-ghost" (click)="run.set(null)">{{ 'COMMON.CLOSE' | translate }}</button>
        </div>
        @if (r.skipped.length) {
          <ul class="mt-2 space-y-1 text-sm">
            @for (s of r.skipped; track s.beneficiaryId) {
              <li>{{ s.beneficiaryName || s.beneficiaryId }} · {{ s.amount | mad }} — {{ s.reason | label: 'SKIP_REASON.' }}</li>
            }
          </ul>
        }
      </section>
    }

    <div class="mt-5 flex flex-wrap items-center gap-2">
      <button type="button" class="chip" [class.chip-active]="!status()" (click)="set({ status: '' })">{{ 'ORDERS.ALL' | translate }}</button>
      @for (s of statuses; track s) {
        <button type="button" class="chip" [class.chip-active]="status() === s" (click)="set({ status: s })">{{ 'PAYOUT_STATUS.' + s | translate }}</button>
      }
      <select class="input ms-auto w-auto" [ngModel]="beneficiaryType() ?? ''" (ngModelChange)="set({ beneficiaryType: $event })" [attr.aria-label]="'EARNINGS.COL_WHO' | translate">
        <option value="">{{ 'EARNINGS.EVERYONE' | translate }}</option>
        @for (t of types; track t) { <option [value]="t">{{ 'ROLES.' + t | translate }}</option> }
      </select>
      @if (beneficiaryId()) { <app-filter-chip label="EARNINGS.FILTER_PERSON" [value]="beneficiaryId()!" (clear)="set({ beneficiaryId: '' })" /> }
    </div>
    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="PAYOUTS.EMPTY" />
      } @else {
        <div class="table-card">
          <table class="table @max-2xl:table-stack">
            <thead>
              <tr>
                <th>{{ 'PAYOUTS.COL_REFERENCE' | translate }}</th>
                <th>{{ 'EARNINGS.COL_WHO' | translate }}</th>
                <th class="text-end">{{ 'PAYMENTS.COL_AMOUNT' | translate }}</th>
                <th>{{ 'ORDERS.COL_STATUS' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (p of list.items(); track p.id) {
                <tr class="cursor-pointer hover:bg-muted/50" tabindex="-1" [routerLink]="['/payouts', p.id]">
                  <td class="cell-title">
                    <a [routerLink]="['/payouts', p.id]" class="font-mono font-semibold hover:text-primary">{{ p.reference }}</a>
                    <p class="text-xs text-muted-foreground">{{ p.createdAt | when }}</p>
                  </td>
                  <td [attr.data-label]="'EARNINGS.COL_WHO' | translate" class="text-sm">{{ p.beneficiaryName || ('COMMON.CLOSED_ACCOUNT' | translate) }}<p class="text-xs text-muted-foreground">{{ 'ROLES.' + p.beneficiaryType | translate }}</p></td>
                  <td [attr.data-label]="'PAYMENTS.COL_AMOUNT' | translate" class="whitespace-nowrap text-end text-sm font-semibold tabular-nums">{{ p.amount | mad }}</td>
                  <td class="cell-status"><app-badge [tone]="statusClasses(p.status)">{{ 'PAYOUT_STATUS.' + p.status | translate }}</app-badge></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>

    @if (confirming()) {
      <app-reason-dialog title="PAYOUTS.RUN_TITLE" text="PAYOUTS.RUN_TEXT" action="PAYOUTS.RUN" [busy]="busy()" (confirm)="runAll()" (cancel)="confirming.set(false)" />
    }
  `,
})
export class PayoutsPage {
  protected readonly access = inject(Access);
  private readonly money = inject(MoneyService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  readonly status = input<string>();
  readonly beneficiaryType = input<string>();
  readonly beneficiaryId = input<string>();

  protected readonly statuses = PAYOUT_STATUSES;
  protected readonly types = BENEFICIARY_TYPES;
  protected readonly statusClasses = paymentStatusClasses;
  protected readonly confirming = signal(false);
  protected readonly busy = signal(false);
  protected readonly run = signal<PayoutRun | null>(null);
  protected readonly list = new PagedList<Payout>(
    (q) => this.money.payouts(q),
    () => ({ status: this.status(), beneficiaryType: this.beneficiaryType(), beneficiaryId: this.beneficiaryId() }),
  );

  constructor() {
    effect(() => {
      this.status();
      this.beneficiaryType();
      this.beneficiaryId();
      untracked(() => this.list.load());
    });
  }

  protected set(change: Record<string, string>): void {
    setQuery(this.router, change);
  }

  protected runAll(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.money.payEveryone().subscribe({
      next: (r) => {
        this.busy.set(false);
        this.confirming.set(false);
        this.run.set(r);
        this.list.load();
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.confirming.set(false);
        this.toasts.error(errorKey(e));
      },
    });
  }
}
