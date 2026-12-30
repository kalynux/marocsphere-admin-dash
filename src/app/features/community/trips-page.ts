import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TripGroup } from '@core/models/trip-group';
import { TripGroupsService } from '@core/services/trip-groups.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { DayPipe, NumPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { TableRoles } from '@shared/ui/table-roles';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { valueOf } from '@shared/utils/resource';
import { TripState } from './trip-state';

/** The travellers' groups: how they do, and which ones need a hand. */
@Component({
  selector: 'app-trips-page',
  imports: [FormsModule, RouterLink, TranslatePipe, DayPipe, Icon, NumPipe, Pager, StateView, TableRoles, TripState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'TRIPS.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'TRIPS.SUBTITLE' | translate }}</p>

    @if (summary(); as s) {
      <dl class="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div class="card"><dt class="text-sm text-muted-foreground">{{ 'TRIPS.OPEN' | translate }}</dt><dd class="mt-1 text-2xl font-semibold tabular-nums">{{ s.open | num }}</dd></div>
        <div class="card"><dt class="text-sm text-muted-foreground">{{ 'TRIPS.TRAVELLERS' | translate }}</dt><dd class="mt-1 text-2xl font-semibold tabular-nums">{{ s.travellers | num }}</dd></div>
        <div class="card"><dt class="text-sm text-muted-foreground">{{ 'TRIPS.WAITING' | translate }}</dt><dd class="mt-1 text-2xl font-semibold tabular-nums">{{ s.waiting | num }}</dd>
          @if (s.waiting) { <button type="button" class="mt-1 text-sm font-semibold text-primary hover:underline" (click)="set({ waiting: 'true', hidden: '', status: '' })">{{ 'TRIPS.SEE_THEM' | translate }}</button> }</div>
        <div class="card"><dt class="text-sm text-muted-foreground">{{ 'TRIPS.ALONE' | translate }}</dt><dd class="mt-1 text-2xl font-semibold tabular-nums">{{ s.alone | num }}</dd></div>
        <div class="card"><dt class="text-sm text-muted-foreground">{{ 'TRIPS.HIDDEN' | translate }}</dt><dd class="mt-1 text-2xl font-semibold tabular-nums">{{ s.hidden | num }}</dd></div>
      </dl>
    }

    <div class="mt-5 flex flex-wrap items-center gap-2">
      <select id="status" class="input w-auto" [ngModel]="status() ?? ''" (ngModelChange)="set({ status: $event })" [attr.aria-label]="'LISTINGS.COL_STATE' | translate">
        <option value="">{{ 'TRIPS.ANY_STATUS' | translate }}</option>
        <option value="OPEN">{{ 'TRIPS.ONLY_OPEN' | translate }}</option>
        <option value="CLOSED">{{ 'TRIPS.ONLY_CLOSED' | translate }}</option>
      </select>
      <select id="hidden" class="input w-auto" [ngModel]="hidden() ?? ''" (ngModelChange)="set({ hidden: $event })" [attr.aria-label]="'LISTINGS.MODERATION' | translate">
        <option value="">{{ 'TRIPS.HIDDEN_OR_NOT' | translate }}</option>
        <option value="true">{{ 'TRIPS.ONLY_HIDDEN' | translate }}</option>
        <option value="false">{{ 'TRIPS.NOT_HIDDEN' | translate }}</option>
      </select>
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" [checked]="waiting() === 'true'" (change)="set({ waiting: $any($event.target).checked ? 'true' : '' })" /> {{ 'TRIPS.ONLY_WAITING' | translate }}</label>
      <form class="flex gap-2 sm:ms-auto" (ngSubmit)="set({ q: text.trim() })" role="search">
        <input id="q" name="q" class="input w-56" [placeholder]="'TRIPS.SEARCH' | translate" [(ngModel)]="text" [attr.aria-label]="'TRIPS.SEARCH' | translate" />
        <button type="submit" class="btn-secondary" [attr.aria-label]="'COMMON.SEARCH' | translate"><app-icon name="search" [size]="18" /></button>
      </form>
    </div>

    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" [message]="filtered() ? 'LISTINGS.NO_MATCH' : 'TRIPS.NONE'" />
      } @else {
        <div class="table-card">
          <table class="table @max-3xl:table-stack">
            <thead>
              <tr>
                <th class="w-2/5">{{ 'TRIPS.COL_GROUP' | translate }}</th>
                <th>{{ 'TRIPS.COL_DATES' | translate }}</th>
                <th>{{ 'TRIPS.COL_ORGANISER' | translate }}</th>
                <th class="text-end">{{ 'TRIPS.COL_MEMBERS' | translate }}</th>
                <th class="text-end">{{ 'TRIPS.COL_REQUESTS' | translate }}</th>
                <th>{{ 'LISTINGS.COL_STATE' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (t of list.items(); track t.id) {
                <tr class="cursor-pointer hover:bg-muted/50" tabindex="-1" [routerLink]="['/trips', t.id]">
                  <td class="cell-title"><a [routerLink]="['/trips', t.id]" dir="auto" class="line-clamp-2 font-semibold wrap-anywhere hover:text-primary">{{ t.title }}</a><p class="text-xs text-muted-foreground">{{ t.city }}</p></td>
                  <td [attr.data-label]="'TRIPS.COL_DATES' | translate">{{ t.startDate | day }} – {{ t.endDate | day }}</td>
                  <td [attr.data-label]="'TRIPS.COL_ORGANISER' | translate">{{ t.organiser.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</td>
                  <td [attr.data-label]="'TRIPS.COL_MEMBERS' | translate" class="text-end tabular-nums">{{ t.memberCount }} / {{ t.places }}</td>
                  <td [attr.data-label]="'TRIPS.COL_REQUESTS' | translate" class="text-end tabular-nums">{{ t.requests | num }}</td>
                  <td [attr.data-label]="'LISTINGS.COL_STATE' | translate"><app-trip-state [trip]="t" /></td>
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
export class TripsPage {
  private readonly trips = inject(TripGroupsService);
  private readonly router = inject(Router);

  readonly status = input<string>();
  readonly hidden = input<string>();
  readonly waiting = input<string>();
  readonly q = input<string>();

  private readonly filters = computed(() => ({ status: this.status(), hidden: this.hidden(), waiting: this.waiting(), q: this.q() }));
  protected readonly filtered = computed(() => Object.values(this.filters()).some(Boolean));
  private readonly numbers = rxResource({ stream: () => this.trips.summary() });
  protected readonly summary = computed(() => valueOf(this.numbers));
  protected text = '';
  protected readonly list = new PagedList<TripGroup>(
    (q) => this.trips.list(q),
    () => this.filters(),
  );

  constructor() {
    effect(() => {
      this.filters();
      untracked(() => {
        this.text = this.q() ?? '';
        this.list.load();
      });
    });
  }

  protected set(change: Record<string, string>): void {
    setQuery(this.router, change);
  }
}
