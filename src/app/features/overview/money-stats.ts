import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Access } from '@core/auth/access';
import { BOOKING_STATUSES, MoneyFigures, MoneyStats, ORDER_STATUSES } from '@core/models/admin';
import { InsightsService } from '@core/services/insights.service';
import { BarList, BarRow } from '@shared/ui/charts/bar-list';
import { LineChart, LinePoint } from '@shared/ui/charts/line-chart';
import { DayPipe, MadPipe, NumPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { TableRoles } from '@shared/ui/table-roles';
import { errorKey } from '@shared/utils/errors';
import { formatMad, localeOf } from '@shared/utils/format';
import { currentLang } from '@shared/utils/lang';
import { PRESETS, Period, monthLabel, periodProblem, presetPeriod, today } from '@shared/utils/period';
import { setQuery } from '@shared/utils/query';
import { valueOf } from '@shared/utils/resource';

/** The amounts of a month, in the order a sale goes through them. */
const FIGURES = ['charged', 'refunded', 'commission', 'fees', 'net', 'paidOut'] as const satisfies readonly (keyof MoneyFigures)[];
type Figure = (typeof FIGURES)[number];

/**
 * The money of a period: tiles, one figure month by month (or all of them as a table), orders
 * and bookings by status, and who sold most. The period is kept in the address. What is owed is
 * the state of now: it stands apart, because the period does not move it.
 */
@Component({
  selector: 'app-money-stats',
  imports: [FormsModule, RouterLink, TranslatePipe, BarList, LineChart, DayPipe, MadPipe, NumPipe, StateView, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <h2 class="section-title">{{ 'MONEY.TITLE' | translate }}</h2>
    <div class="mt-3 flex flex-wrap items-end gap-2">
      <button type="button" class="chip" [class.chip-active]="!from() && !to()" [attr.aria-pressed]="!from() && !to()" (click)="choose({ from: '', to: '' })">{{ 'MONEY.PRESET_LAST_12' | translate }}</button>
      @for (p of presets; track p.key) {
        <button type="button" class="chip" [class.chip-active]="chosen(p.period)" [attr.aria-pressed]="chosen(p.period)" (click)="choose(p.period)">{{ 'MONEY.PRESET_' + p.key | translate }}</button>
      }
      <div class="flex flex-wrap items-end gap-2">
        <label class="text-xs text-muted-foreground">
          <span class="block">{{ 'MONEY.FROM' | translate }}</span>
          <input type="date" id="money-from" name="from" class="input w-auto" min="2000-01-01" max="2100-12-31" [ngModel]="draft().from" (ngModelChange)="edit({ from: $event })" [attr.aria-invalid]="!!problem()" />
        </label>
        <label class="text-xs text-muted-foreground">
          <span class="block">{{ 'MONEY.TO' | translate }}</span>
          <input type="date" id="money-to" name="to" class="input w-auto" min="2000-01-01" max="2100-12-31" [ngModel]="draft().to" (ngModelChange)="edit({ to: $event })" [attr.aria-invalid]="!!problem()" />
        </label>
      </div>
    </div>
    @if (problem(); as p) { <p class="field-error" role="alert">{{ 'MONEY.PERIOD_' + p | translate }}</p> }

    @if (money.error()) {
      <div class="mt-4"><app-state kind="error" [message]="error()" (retry)="money.reload()" /></div>
    } @else if (!m()) {
      <app-state kind="loading" />
    }
    @if (m(); as m) {
      <div class="transition-opacity" [class.opacity-50]="money.isLoading()" [attr.aria-busy]="money.isLoading()">
        <dl class="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          @for (f of figures; track f) {
            <div class="card p-4">
              <dt class="text-xs text-muted-foreground">{{ 'MONEY.' + f | translate }}</dt>
              <dd class="mt-1 text-lg font-bold tabular-nums sm:text-xl" [class.text-red-700]="m.totals[f] < 0">{{ m.totals[f] | mad }}</dd>
              <dd class="hint">
                @switch (f) {
                  @case ('charged') { {{ 'MONEY.CHARGED_HINT' | translate: { count: (m.totals.payments | num), shipping: (m.totals.shipping | mad) } }} }
                  @case ('net') { {{ 'MONEY.NET_HINT' | translate }} }
                }
                @if ((f === 'fees' || f === 'net') && m.totals.paymentsWithoutFee) {
                  <span class="block font-medium text-amber-800">{{ 'MONEY.FEE_UNKNOWN' | translate: { count: (m.totals.paymentsWithoutFee | num) } }}</span>
                }
              </dd>
            </div>
          }
        </dl>

        <div class="card mt-6">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h3 class="text-sm font-semibold">{{ 'MONEY.BY_MONTH' | translate }}</h3>
            <button type="button" class="text-xs font-medium text-muted-foreground hover:text-foreground" [attr.aria-pressed]="asTable()" (click)="asTable.set(!asTable())">
              {{ (asTable() ? 'CHART.SHOW_CHART' : 'CHART.SHOW_TABLE') | translate }}
            </button>
          </div>
          @if (asTable()) {
            <div class="@container mt-2 overflow-x-auto">
              <table class="table text-sm @max-3xl:table-stack">
                <thead>
                  <tr>
                    <th>{{ 'MONEY.MONTH' | translate }}</th>
                    @for (f of figures; track f) { <th class="text-end">{{ 'MONEY.' + f | translate }}</th> }
                  </tr>
                </thead>
                <tbody>
                  @for (row of m.months; track row.month) {
                    <tr>
                      <td class="cell-title whitespace-nowrap">{{ month(row.month) }}</td>
                      @for (f of figures; track f) {
                        <td [attr.data-label]="'MONEY.' + f | translate" class="whitespace-nowrap text-end tabular-nums" [class.text-red-700]="row.figures[f] < 0">{{ row.figures[f] | mad }}</td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <div class="mt-3 flex flex-wrap gap-2" role="group" [attr.aria-label]="'MONEY.FIGURE' | translate">
              @for (f of figures; track f) {
                <button type="button" class="chip" [class.chip-active]="figure() === f" [attr.aria-pressed]="figure() === f" (click)="figure.set(f)">{{ 'MONEY.' + f | translate }}</button>
              }
            </div>
            <app-line-chart class="mt-3 block" [points]="points()" [format]="amount" [axis]="axis" [ownTable]="false" [summary]="('MONEY.' + figure() | translate) + ', ' + ('MONEY.BY_MONTH' | translate)" />
          }
          <p class="hint mt-2">{{ 'MONEY.MONTHS_HINT' | translate: { from: (m.from | day), to: (m.to | day) } }}</p>
        </div>

        <div class="mt-6 grid gap-6 lg:grid-cols-2">
          <div class="card"><app-bar-list title="MONEY.ORDERS" column="OVERVIEW.COL_STATUS" empty="MONEY.NO_ORDERS" [rows]="orders()" /></div>
          <div class="card"><app-bar-list title="MONEY.BOOKINGS" column="OVERVIEW.COL_STATUS" empty="MONEY.NO_BOOKINGS" [rows]="bookings()" /></div>
          @for (list of sellers(); track list.kind) {
            <div class="card min-w-0">
              <h3 class="text-sm font-semibold">{{ list.title | translate }}</h3>
              @if (list.rows.length) {
                <div class="@container mt-2 overflow-x-auto">
                  <table class="table text-sm @max-[26rem]:table-stack @min-[26rem]:[&_:is(th,td)]:px-2">
                    <thead>
                      <tr>
                        <th>{{ 'MONEY.COL_NAME' | translate }}</th>
                        <th class="text-end">{{ 'MONEY.COL_COUNT' | translate }}</th>
                        <th class="text-end">{{ 'MONEY.COL_SALES' | translate }}</th>
                        <th class="text-end">{{ 'MONEY.commission' | translate }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (s of list.rows; track s.id) {
                        <tr>
                          <td class="cell-title">
                            @if (s.name && canOpen) { <a class="font-medium hover:text-primary" [routerLink]="['/accounts', list.kind, s.id]">{{ s.name }}</a> }
                            @else { {{ s.name ?? ('COMMON.CLOSED_ACCOUNT' | translate) }} }
                          </td>
                          <td [attr.data-label]="'MONEY.COL_COUNT' | translate" class="text-end tabular-nums">{{ s.count | num }}</td>
                          <td [attr.data-label]="'MONEY.COL_SALES' | translate" class="whitespace-nowrap text-end tabular-nums">{{ s.sales | mad }}</td>
                          <td [attr.data-label]="'MONEY.commission' | translate" class="whitespace-nowrap text-end tabular-nums">{{ s.commission | mad }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              } @else {
                <p class="mt-3 text-sm text-muted-foreground">{{ 'MONEY.NO_SALES' | translate }}</p>
              }
            </div>
          }
        </div>

        <div class="card mt-6">
          <h3 class="text-sm font-semibold">{{ 'MONEY.OWED' | translate }}</h3>
          <p class="hint">{{ 'MONEY.OWED_HINT' | translate }}</p>
          <dl class="mt-3 grid gap-3 sm:grid-cols-3">
            @for (o of owed(); track o.key) {
              <div>
                <dt class="text-xs text-muted-foreground">{{ 'MONEY.OWED_' + o.key | translate }}</dt>
                <dd class="mt-1 text-lg font-bold tabular-nums" [class.text-red-700]="o.value < 0">{{ o.value | mad }}</dd>
              </div>
            }
          </dl>
        </div>
      </div>
    }
  `,
})
export class MoneyStatsView {
  private readonly insights = inject(InsightsService);
  private readonly router = inject(Router);
  private readonly lang = currentLang();

  /** `YYYY-MM-DD`; none of the two is the last twelve months. */
  readonly from = input<string>();
  readonly to = input<string>();

  protected readonly canOpen = inject(Access).can('ACCOUNTS_VIEW');
  protected readonly figures = FIGURES;
  protected readonly presets = PRESETS.map((key) => ({ key, period: presetPeriod(key, today()) }));

  protected readonly money = rxResource({
    params: () => ({ from: this.from(), to: this.to() }),
    stream: ({ params }) => this.insights.money(params.from, params.to),
  });
  /** The last figures stay in view, dimmed, while another period is counted. */
  protected readonly m = linkedSignal<MoneyStats | undefined, MoneyStats | undefined>({
    source: () => valueOf(this.money),
    computation: (now, before) => now ?? (this.money.error() ? undefined : before?.value),
  });
  protected readonly error = computed(() => (this.money.error() ? errorKey(this.money.error()) : ''));

  /** The dates in the two fields: what is typed, or the period the API used. */
  protected readonly draft = linkedSignal<Period>(() => ({ from: this.from() ?? this.m()?.from ?? '', to: this.to() ?? this.m()?.to ?? '' }));
  protected readonly problem = computed(() => {
    const draft = this.draft();
    return draft.from || draft.to ? periodProblem(draft) : null;
  });

  protected readonly asTable = signal(false);
  protected readonly figure = signal<Figure>('charged');
  protected readonly points = computed<LinePoint[]>(() =>
    (this.m()?.months ?? []).map((row) => ({ key: row.month, label: this.month(row.month), value: row.figures[this.figure()] })),
  );
  protected readonly amount = (centimes: number) => formatMad(centimes, localeOf(this.lang()));
  protected readonly axis = (centimes: number) =>
    new Intl.NumberFormat(localeOf(this.lang()), { notation: 'compact', maximumFractionDigits: 1 }).format(centimes / 100);

  protected readonly orders = computed(() => this.byStatus(this.m()?.orders, ORDER_STATUSES, 'ORDER_STATUS.'));
  protected readonly bookings = computed(() => this.byStatus(this.m()?.bookings, BOOKING_STATUSES, 'BOOKING_STATUS.'));
  protected readonly sellers = computed(() => [
    { kind: 'artisans', title: 'MONEY.TOP_ARTISANS', rows: this.m()?.topArtisans ?? [] },
    { kind: 'guides', title: 'MONEY.TOP_GUIDES', rows: this.m()?.topGuides ?? [] },
  ]);
  protected readonly owed = computed(() => {
    const owed = this.m()?.owed;
    return owed ? [{ key: 'HELD', value: owed.held }, { key: 'AVAILABLE', value: owed.available }, { key: 'IN_PAYOUT', value: owed.inPayout }] : [];
  });

  protected month(month: string): string {
    return monthLabel(month, localeOf(this.lang()));
  }

  protected chosen(period: Period): boolean {
    return this.from() === period.from && this.to() === period.to;
  }

  protected choose(period: Period): void {
    // The same dates again would not reach the inputs, so what was typed is put right here.
    this.draft.set(period.from ? period : { from: this.m()?.from ?? '', to: this.m()?.to ?? '' });
    setQuery(this.router, { ...period });
  }

  protected edit(change: Partial<Period>): void {
    const period = { ...this.draft(), ...change };
    this.draft.set(period);
    if (!periodProblem(period)) setQuery(this.router, { ...period });
  }

  private byStatus(counted: { total: number; byStatus: Record<string, number> } | undefined, statuses: readonly string[], prefix: string): BarRow[] {
    if (!counted?.total) return [];
    return statuses.map((s) => ({ key: s, label: prefix + s, value: counted.byStatus[s] ?? 0 }));
  }
}
