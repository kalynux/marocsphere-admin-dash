import { ChangeDetectionStrategy, Component, effect, inject, input, linkedSignal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AdminBooking, BOOKING_STATUSES, OFFERING_TYPES } from '@core/models/admin';
import { OperationsService } from '@core/services/operations.service';
import { FilterChip } from '@shared/ui/filter-chip';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { MadPipe, WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { TableRoles } from '@shared/ui/table-roles';
import { PagedList } from '@shared/utils/paged-list';
import { dayEnd, dayStart } from '@shared/utils/period';
import { setQuery } from '@shared/utils/query';
import { bookingStatusClasses } from '@shared/utils/status-styles';

const SORTS = ['newest', 'start_asc', 'start_desc'] as const;

/** Every booking (workshops, experiences, private guides), filtered by status, type, session day or person. */
@Component({
  selector: 'app-bookings-page',
  imports: [FormsModule, RouterLink, TranslatePipe, FilterChip, Icon, Pager, MadPipe, WhenPipe, StateView, StatusBadge, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'BOOKINGS.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'BOOKINGS.SUBTITLE' | translate }}</p>

    <div class="mt-5 flex flex-wrap items-center gap-2">
      <select class="input w-auto" [ngModel]="statusF()" (ngModelChange)="set({ status: $event })" [attr.aria-label]="'BOOKINGS.COL_STATUS' | translate">
        <option value="">{{ 'BOOKINGS.ALL_STATUSES' | translate }}</option>
        @for (s of statuses; track s) { <option [value]="s">{{ 'BOOKING_STATUS.' + s | translate }}</option> }
      </select>
      <select class="input w-auto" [ngModel]="typeF()" (ngModelChange)="set({ offeringType: $event })" [attr.aria-label]="'BOOKINGS.COL_TYPE' | translate">
        <option value="">{{ 'BOOKINGS.ALL_TYPES' | translate }}</option>
        @for (t of types; track t) { <option [value]="t">{{ 'OFFERING.' + t | translate }}</option> }
      </select>
      <select class="input w-auto" [ngModel]="sort() ?? 'newest'" (ngModelChange)="set({ sort: $event === 'newest' ? '' : $event })" [attr.aria-label]="'BOOKINGS.SORT' | translate">
        @for (s of sorts; track s) { <option [value]="s">{{ 'BOOKINGS.SORT_' + s | translate }}</option> }
      </select>
      <label class="flex items-center gap-2 text-sm text-muted-foreground">
        {{ 'BOOKINGS.FROM' | translate }}
        <input type="date" id="b-from" class="input w-auto" [ngModel]="from() ?? ''" (ngModelChange)="set({ from: $event })" />
      </label>
      <label class="flex items-center gap-2 text-sm text-muted-foreground">
        {{ 'BOOKINGS.TO' | translate }}
        <input type="date" id="b-to" class="input w-auto" [ngModel]="to() ?? ''" (ngModelChange)="set({ to: $event })" />
      </label>
      <form class="ms-auto flex gap-2" (ngSubmit)="set({ reference: text.trim() })" role="search">
        <input name="ref" class="input w-48" [placeholder]="'BOOKINGS.REFERENCE' | translate" [(ngModel)]="text" [attr.aria-label]="'BOOKINGS.REFERENCE' | translate" />
        <button type="submit" class="btn-secondary" [attr.aria-label]="'COMMON.SEARCH' | translate"><app-icon name="search" [size]="18" /></button>
      </form>
    </div>
    @if (clientId() || providerId()) {
      <div class="mt-3 flex flex-wrap gap-2">
        @if (clientId()) { <app-filter-chip label="BOOKINGS.FILTER_CLIENT" [value]="clientId()!" (clear)="set({ clientId: '' })" /> }
        @if (providerId()) { <app-filter-chip [label]="'BOOKINGS.FILTER_' + (providerType() || 'PROVIDER')" [value]="providerId()!" (clear)="set({ providerId: '', providerType: '' })" /> }
      </div>
    }

    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="BOOKINGS.EMPTY" />
      } @else {
        <div class="table-card">
          <table class="table @max-3xl:table-stack">
            <thead>
              <tr>
                <th>{{ 'BOOKINGS.COL_BOOKING' | translate }}</th>
                <th>{{ 'BOOKINGS.COL_CLIENT' | translate }}</th>
                <th>{{ 'BOOKINGS.COL_PROVIDER' | translate }}</th>
                <th>{{ 'BOOKINGS.COL_START' | translate }}</th>
                <th class="text-end">{{ 'BOOKINGS.COL_AMOUNT' | translate }}</th>
                <th>{{ 'BOOKINGS.COL_STATUS' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (b of list.items(); track b.id) {
                <tr class="cursor-pointer hover:bg-muted/50" tabindex="-1" [routerLink]="['/bookings', b.id]">
                  <td class="cell-title">
                    <a [routerLink]="['/bookings', b.id]" class="font-semibold hover:text-primary">{{ b.reference }}</a>
                    <p class="text-xs text-muted-foreground">{{ 'OFFERING.' + b.offeringType | translate }} · {{ b.snapshot.title }}</p>
                  </td>
                  <td [attr.data-label]="'BOOKINGS.COL_CLIENT' | translate" class="text-sm">{{ b.client.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</td>
                  <td [attr.data-label]="'BOOKINGS.COL_PROVIDER' | translate" class="text-sm">{{ b.provider.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</td>
                  <td [attr.data-label]="'BOOKINGS.COL_START' | translate" class="whitespace-nowrap text-sm">{{ b.startAt | when: b.timezone }}</td>
                  <td [attr.data-label]="'BOOKINGS.COL_AMOUNT' | translate" class="whitespace-nowrap text-end text-sm tabular-nums">{{ b.amount | mad }}</td>
                  <td class="cell-status"><app-badge [tone]="statusClasses(b.status)">{{ 'BOOKING_STATUS.' + b.status | translate }}</app-badge></td>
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
export class BookingsPage {
  private readonly operations = inject(OperationsService);
  private readonly router = inject(Router);

  readonly status = input<string>();
  readonly offeringType = input<string>();
  readonly reference = input<string>();
  readonly sort = input<string>();
  /** Days (`YYYY-MM-DD`) of the sessions, both included. */
  readonly from = input<string>();
  readonly to = input<string>();
  readonly clientId = input<string>();
  readonly providerType = input<string>();
  readonly providerId = input<string>();

  protected readonly statusF = linkedSignal(() => this.status() ?? '');
  protected readonly typeF = linkedSignal(() => this.offeringType() ?? '');
  protected readonly statuses = BOOKING_STATUSES;
  protected readonly types = OFFERING_TYPES;
  protected readonly sorts = SORTS;
  protected readonly statusClasses = bookingStatusClasses;
  protected text = '';
  protected readonly list = new PagedList<AdminBooking>(
    (q) => this.operations.bookings(q),
    () => ({
      status: this.status(),
      offeringType: this.offeringType(),
      reference: this.reference(),
      sort: this.sort(),
      from: dayStart(this.from() ?? ''),
      to: dayEnd(this.to() ?? ''),
      clientId: this.clientId(),
      providerType: this.providerType(),
      providerId: this.providerId(),
    }),
  );

  constructor() {
    // Filters live in the address: any change loads again.
    effect(() => {
      this.status();
      this.offeringType();
      this.reference();
      this.sort();
      this.from();
      this.to();
      this.clientId();
      this.providerType();
      this.providerId();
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
