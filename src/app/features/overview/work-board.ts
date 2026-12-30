import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { of } from 'rxjs';
import { Access } from '@core/auth/access';
import { NextDeparture, TODO_PLACES } from '@core/models/todo';
import { NetworkService } from '@core/services/network.service';
import { TodoService } from '@core/services/todo.service';
import { Icon } from '@shared/ui/icon';
import { DayPipe, MadPipe, NumPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { today } from '@shared/utils/period';
import { valueOf } from '@shared/utils/resource';

/** What to do now, the departures that leave next, and what the last 30 days gave. */
@Component({
  selector: 'app-work-board',
  imports: [RouterLink, TranslatePipe, DayPipe, Icon, MadPipe, NumPipe, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="grid items-start gap-6 xl:grid-cols-5">
      <section class="card min-w-0 p-0 xl:col-span-2" aria-labelledby="todo-title">
        <div class="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 id="todo-title" class="section-title">{{ 'TODO.TITLE' | translate }}</h2>
          @if (total(); as n) { <app-badge tone="bg-primary text-primary-foreground">{{ n | num }}</app-badge> }
        </div>
        @if (service.todo()) {
          <ul class="divide-y divide-border">
            @for (item of items(); track item.kind) {
              <li>
                <a [routerLink]="item.place.path" [queryParams]="item.place.query" class="flex items-center gap-3 px-5 py-3.5 hover:bg-muted">
                  <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" [class]="item.place.urgent ? 'bg-red-50 text-red-700' : 'bg-muted text-primary'"><app-icon [name]="item.place.icon" /></span>
                  <span class="min-w-0 flex-1">
                    <span class="block text-sm font-semibold">{{ 'TODO.' + item.kind | translate }}</span>
                    <span class="block text-xs text-muted-foreground">{{ 'TODO.' + item.kind + '_HELP' | translate }}</span>
                  </span>
                  <span class="text-lg font-bold tabular-nums">{{ item.count | num }}</span>
                </a>
              </li>
            } @empty {
              <li class="flex items-center gap-3 px-5 py-6 text-sm">
                <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-700"><app-icon name="check" /></span>
                {{ 'TODO.NOTHING' | translate }}
              </li>
            }
          </ul>
        } @else if (service.error(); as e) {
          <app-state kind="error" [message]="$any(e)" (retry)="service.refresh()" />
        } @else { <app-state kind="loading" /> }
      </section>

      @if (service.todo()?.nextDepartures; as departures) {
        <section class="card min-w-0 p-0 xl:col-span-3" aria-labelledby="next-title">
          <div class="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <h2 id="next-title" class="section-title">{{ 'TODO.NEXT' | translate }}</h2>
            <a routerLink="/departures" class="text-sm font-semibold text-primary hover:underline">{{ 'TODO.ALL_DEPARTURES' | translate }}</a>
          </div>
          <ul class="divide-y divide-border">
            @for (d of departures; track d.id) {
              <li>
                <a [routerLink]="['/departures', d.id]" class="grid gap-2 px-5 py-3.5 hover:bg-muted sm:grid-cols-[minmax(0,1fr)_11rem] sm:items-center sm:gap-5">
                  <span class="min-w-0">
                    <span class="block truncate text-sm font-semibold" dir="auto">{{ d.title }}</span>
                    <span class="block text-xs text-muted-foreground">{{ d.startDate | day }} · {{ d.startTime }} · {{ d.city }}</span>
                    <span class="mt-1.5 flex flex-wrap gap-1.5">
                      <app-badge [tone]="d.status === 'CONFIRMED' ? 'bg-green-50 text-green-800' : 'bg-muted text-muted-foreground'">{{ 'DEPARTURE_STATE.' + d.status | translate }}</app-badge>
                      @if (!d.sold) { <app-badge tone="bg-amber-50 text-amber-900">{{ 'TODO.NO_AGENCY' | translate }}</app-badge> }
                      @if (!d.hostOnSite) { <app-badge tone="bg-red-50 text-red-800">{{ 'TODO.NOT_SEEN' | translate }}</app-badge> }
                      @if (d.paused) { <app-badge tone="bg-red-50 text-red-800">{{ 'NETWORK.PAUSED' | translate }}</app-badge> }
                    </span>
                  </span>
                  <span>
                    <span class="flex justify-between text-xs tabular-nums"><span class="font-semibold">{{ 'TODO.PEOPLE' | translate: { count: d.peopleCount, max: d.maxPeople } }}</span></span>
                    <span class="mt-1 block h-2 overflow-hidden rounded-full bg-muted"><span class="block h-full rounded-full" [class]="full(d) ? 'bg-green-600' : 'bg-amber-500'" [style.width.%]="(100 * d.peopleCount) / d.maxPeople"></span></span>
                    <span class="mt-1 block text-xs text-muted-foreground">{{ (full(d) ? 'TODO.ENOUGH' : 'TODO.MISSING') | translate: { count: d.minPeople - d.peopleCount, date: (d.decideBy | day) } }}</span>
                  </span>
                </a>
              </li>
            } @empty { <li class="px-5 py-6 text-sm text-muted-foreground">{{ 'DEPARTURES.NONE' | translate }}</li> }
          </ul>
        </section>
      }
    </div>

    @if (month(); as r) {
      <section class="mt-6">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="section-title">{{ 'TODO.LAST_30' | translate }}</h2>
          <a routerLink="/partners/results" class="text-sm font-semibold text-primary hover:underline">{{ 'NETWORK.RESULTS' | translate }}</a>
        </div>
        <dl class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          <div class="card p-4"><dt class="text-xs text-muted-foreground">{{ 'NETWORK.R_DEPARTURES' | translate }}</dt><dd class="mt-1 text-2xl font-bold tabular-nums">{{ r.departures | num }}</dd></div>
          <div class="card p-4"><dt class="text-xs text-muted-foreground">{{ 'NETWORK.R_PEOPLE' | translate }}</dt><dd class="mt-1 text-2xl font-bold tabular-nums">{{ r.people | num }}</dd></div>
          <div class="card p-4"><dt class="text-xs text-muted-foreground">{{ 'NETWORK.R_PRESENT' | translate }}</dt><dd class="mt-1 text-2xl font-bold tabular-nums">{{ r.present | num }}</dd></div>
          <div class="card p-4"><dt class="text-xs text-muted-foreground">{{ 'NETWORK.R_RECEIVED' | translate: { count: r.receipts } }}</dt><dd class="mt-1 text-2xl font-bold tabular-nums">{{ r.received | mad }}</dd></div>
          <div class="card p-4"><dt class="text-xs text-muted-foreground">{{ 'NETWORK.R_REVIEWS' | translate }}</dt><dd class="mt-1 text-2xl font-bold tabular-nums">{{ r.averageRating === null ? '–' : (r.averageRating | num) + ' / 5' }}</dd></div>
          <div class="card p-4"><dt class="text-xs text-muted-foreground">{{ 'NETWORK.R_PASSPORTS' | translate }}</dt><dd class="mt-1 text-2xl font-bold tabular-nums">{{ r.passports | num }}</dd></div>
        </dl>
      </section>
    }
  `,
})
export class WorkBoard {
  protected readonly service = inject(TodoService);
  private readonly network = inject(NetworkService);
  private readonly canRead = inject(Access).can('COOPERATIVES_VIEW');

  protected readonly items = computed(() =>
    (this.service.todo()?.items ?? []).filter((i) => i.kind in TODO_PLACES).map((i) => ({ ...i, place: TODO_PLACES[i.kind] })),
  );
  protected readonly total = computed(() => this.items().reduce((sum, i) => sum + i.count, 0));
  private readonly results = rxResource({
    stream: () => {
      const to = today();
      const from = new Date(new Date(to).getTime() - 30 * 86_400_000).toISOString().slice(0, 10);
      return this.canRead ? this.network.results(from, to) : of(null);
    },
  });
  protected readonly month = computed(() => valueOf(this.results) ?? null);

  constructor() {
    // Back from a page where something was dealt with.
    if (this.service.todo()) this.service.refresh();
    else this.service.start();
  }

  protected full(d: NextDeparture): boolean {
    return d.peopleCount >= d.minPeople;
  }
}
