import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Access } from '@core/auth/access';
import { StaffDeparture } from '@core/models/departure';
import { DeparturesService } from '@core/services/departures.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { DayPipe, MadPipe, NumPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { TableRoles } from '@shared/ui/table-roles';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { valueOf } from '@shared/utils/resource';
import { DepartureState } from './departure-state';

/** Every departure: those that wait for a yes, and those that lack people. */
@Component({
  selector: 'app-departures-page',
  imports: [FormsModule, RouterLink, TranslatePipe, DayPipe, DepartureState, Icon, MadPipe, NumPipe, Pager, StateView, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="max-w-2xl">
        <h1 class="page-title">{{ 'DEPARTURES.TITLE' | translate }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ 'DEPARTURES.SUBTITLE' | translate }}</p>
      </div>
      @if (access.can('COOPERATIVES_EDIT')) { <a routerLink="/departures/new" class="btn-primary"><app-icon name="plus" [size]="16" /> {{ 'DEPARTURES.NEW' | translate }}</a> }
    </div>

    @if (summary(); as s) {
      <dl class="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div class="card"><dt class="text-sm text-muted-foreground">{{ 'DEPARTURES.PROPOSED' | translate }}</dt><dd class="mt-1 text-2xl font-semibold tabular-nums">{{ s.proposed | num }}</dd>
          @if (s.proposed) { <button type="button" class="mt-1 text-sm font-semibold text-primary hover:underline" (click)="set({ status: 'PROPOSED', hostType: '' })">{{ 'TRIPS.SEE_THEM' | translate }}</button> }</div>
        <div class="card"><dt class="text-sm text-muted-foreground">{{ 'DEPARTURES.OPEN' | translate }}</dt><dd class="mt-1 text-2xl font-semibold tabular-nums">{{ s.open | num }}</dd></div>
        <div class="card"><dt class="text-sm text-muted-foreground">{{ 'DEPARTURES.DECIDING' | translate }}</dt><dd class="mt-1 text-2xl font-semibold tabular-nums">{{ s.deciding | num }}</dd></div>
        <div class="card"><dt class="text-sm text-muted-foreground">{{ 'DEPARTURES.CONFIRMED' | translate }}</dt><dd class="mt-1 text-2xl font-semibold tabular-nums">{{ s.confirmed | num }}</dd></div>
        <div class="card"><dt class="text-sm text-muted-foreground">{{ 'DEPARTURES.TRAVELLERS' | translate }}</dt><dd class="mt-1 text-2xl font-semibold tabular-nums">{{ s.travellers | num }}</dd></div>
      </dl>
    }

    <div class="mt-5 flex flex-wrap items-center gap-2">
      <select id="status" class="input w-auto" [ngModel]="status() ?? ''" (ngModelChange)="set({ status: $event })" [attr.aria-label]="'LISTINGS.COL_STATE' | translate">
        <option value="">{{ 'LISTINGS.ANY_STATUS' | translate }}</option>
        @for (s of statuses; track s) { <option [value]="s">{{ 'DEPARTURE_STATE.' + s | translate }}</option> }
      </select>
      <select id="host" class="input w-auto" [ngModel]="hostType() ?? ''" (ngModelChange)="set({ hostType: $event })" [attr.aria-label]="'DEPARTURES.COL_HOST' | translate">
        <option value="">{{ 'DEPARTURES.ANY_HOST' | translate }}</option>
        <option value="GUIDE">{{ 'DEPARTURES.GUIDES' | translate }}</option>
        <option value="COOPERATIVE">{{ 'DEPARTURES.COOPERATIVES' | translate }}</option>
      </select>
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
        <app-state kind="empty" [message]="filtered() ? 'LISTINGS.NO_MATCH' : 'DEPARTURES.NONE'" />
      } @else {
        <div class="table-card">
          <table class="table @max-3xl:table-stack">
            <thead>
              <tr>
                <th class="w-2/5">{{ 'DEPARTURES.COL_DEPARTURE' | translate }}</th>
                <th>{{ 'TRIPS.COL_DATES' | translate }}</th>
                <th>{{ 'DEPARTURES.COL_HOST' | translate }}</th>
                <th class="text-end">{{ 'LISTINGS.COL_PRICE' | translate }}</th>
                <th class="text-end">{{ 'TRIPS.COL_MEMBERS' | translate }}</th>
                <th>{{ 'LISTINGS.COL_STATE' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of list.items(); track row.departure.id) {
                @let d = row.departure;
                <tr class="cursor-pointer hover:bg-muted/50" tabindex="-1" [routerLink]="['/departures', d.id]">
                  <td class="cell-title"><a [routerLink]="['/departures', d.id]" dir="auto" class="line-clamp-2 font-semibold wrap-anywhere hover:text-primary">{{ d.title }}</a><p class="text-xs text-muted-foreground">{{ d.city }}</p></td>
                  <td [attr.data-label]="'TRIPS.COL_DATES' | translate">{{ d.startDate | day }}@if (d.endDate !== d.startDate) { – {{ d.endDate | day }} }</td>
                  <td [attr.data-label]="'DEPARTURES.COL_HOST' | translate">{{ d.host.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</td>
                  <td [attr.data-label]="'LISTINGS.COL_PRICE' | translate" class="text-end tabular-nums">{{ d.pricePerPerson | mad }}</td>
                  <td [attr.data-label]="'TRIPS.COL_MEMBERS' | translate" class="text-end tabular-nums">{{ d.peopleCount }} / {{ d.minPeople }}–{{ d.maxPeople }}</td>
                  <td [attr.data-label]="'LISTINGS.COL_STATE' | translate"><app-departure-state [departure]="d" /></td>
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
export class DeparturesPage {
  protected readonly access = inject(Access);
  private readonly departures = inject(DeparturesService);
  private readonly router = inject(Router);

  readonly status = input<string>();
  readonly hostType = input<string>();
  readonly q = input<string>();

  protected readonly statuses = ['PROPOSED', 'OPEN', 'CONFIRMED', 'CANCELLED'];
  private readonly filters = computed(() => ({ status: this.status(), hostType: this.hostType(), q: this.q() }));
  protected readonly filtered = computed(() => Object.values(this.filters()).some(Boolean));
  private readonly numbers = rxResource({ stream: () => this.departures.summary() });
  protected readonly summary = computed(() => valueOf(this.numbers));
  protected text = '';
  protected readonly list = new PagedList<StaffDeparture>(
    (q) => this.departures.list(q),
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
