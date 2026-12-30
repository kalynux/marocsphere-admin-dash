import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { of } from 'rxjs';
import { Access } from '@core/auth/access';
import { visibleNav } from '@core/auth/nav';
import { Session } from '@core/auth/session';
import { BOOKING_STATUSES, Bar } from '@core/models/admin';
import { InboxService } from '@core/services/inbox.service';
import { InsightsService } from '@core/services/insights.service';
import { Platform } from '@core/services/platform.service';
import { BarList, BarRow } from '@shared/ui/charts/bar-list';
import { Icon } from '@shared/ui/icon';
import { WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { TableRoles } from '@shared/ui/table-roles';
import { errorKey } from '@shared/utils/errors';
import { currentLang } from '@shared/utils/lang';
import { countryName, languageName } from '@shared/utils/names';
import { valueOf } from '@shared/utils/resource';
import { MoneyStatsView } from './money-stats';
import { WorkBoard } from './work-board';

/**
 * The first page: what waits for the member, the next departures, the support queue for agents, then the platform's
 * figures for those who may see them (`STATS_VIEW`); the others get a way in to every page they may open.
 */
@Component({
  selector: 'app-overview-page',
  imports: [RouterLink, TranslatePipe, BarList, Icon, MoneyStatsView, WhenPipe, StateView, TableRoles, WorkBoard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'OVERVIEW.HELLO' | translate: { name: session.user()?.firstName ?? '' } }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'OVERVIEW.SUBTITLE' | translate }}</p>

    @if (session.role() === 'SUPPORT') {
      <a routerLink="/inbox" class="card mt-6 flex items-center gap-4 hover:border-primary">
        <span class="flex h-12 w-12 items-center justify-center rounded-xl bg-muted"><app-icon name="inbox" /></span>
        <span class="flex-1">
          <span class="block text-2xl font-bold tabular-nums">{{ inbox.waiting() }}</span>
          <span class="block text-sm text-muted-foreground">{{ 'OVERVIEW.QUEUE' | translate }}</span>
        </span>
        <span class="btn-primary">{{ 'OVERVIEW.OPEN_INBOX' | translate }}</span>
      </a>
    }

    <app-work-board class="mt-6" />

    @if (canStats) {
      @if (stats.isLoading() && !s()) {
        <app-state kind="loading" />
      } @else if (stats.error()) {
        <div class="mt-6"><app-state kind="error" [message]="error()" (retry)="stats.reload()" /></div>
      } @else if (s(); as s) {
        <section class="mt-8">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h2 class="section-title">{{ 'OVERVIEW.MARKETPLACE' | translate }}</h2>
            <p class="text-xs text-muted-foreground">{{ 'OVERVIEW.GENERATED' | translate: { at: (s.generatedAt | when) } }}</p>
          </div>
          <dl class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
            @for (t of tiles(); track t.key) {
              <div class="card p-4">
                <dt class="text-xs text-muted-foreground">{{ 'STATS.' + t.key | translate }}</dt>
                <dd class="mt-1 text-2xl font-bold tabular-nums">{{ t.value }}</dd>
              </div>
            }
          </dl>
        </section>
      }

      <app-money-stats class="mt-8" [from]="from()" [to]="to()" />

      @if (s(); as s) {
        <section class="mt-8 grid gap-6 xl:grid-cols-2">
          <div class="card @container overflow-x-auto">
            <h2 class="text-sm font-semibold">{{ 'OVERVIEW.ACCOUNTS' | translate }}</h2>
            <table class="table mt-2 text-sm @max-[26rem]:table-stack @min-[26rem]:[&_:is(th,td)]:px-2">
              <thead>
                <tr>
                  <th>{{ 'OVERVIEW.COL_ROLE' | translate }}</th>
                  <th class="text-end">{{ 'OVERVIEW.COL_TOTAL' | translate }}</th>
                  <th class="text-end">{{ 'OVERVIEW.COL_ENABLED' | translate }}</th>
                  <th class="text-end">{{ 'OVERVIEW.COL_SUSPENDED' | translate }}</th>
                  <th class="text-end">{{ 'OVERVIEW.COL_NEW' | translate }}</th>
                </tr>
              </thead>
              <tbody>
                @for (r of s.accounts; track r.role) {
                  <tr>
                    <td class="cell-title">{{ 'ROLES.' + r.role | translate }}</td>
                    <td [attr.data-label]="'OVERVIEW.COL_TOTAL' | translate" class="text-end font-semibold tabular-nums">{{ r.total }}</td>
                    <td [attr.data-label]="'OVERVIEW.COL_ENABLED' | translate" class="text-end tabular-nums">{{ r.enabled }}</td>
                    <td [attr.data-label]="'OVERVIEW.COL_SUSPENDED' | translate" class="text-end tabular-nums">{{ r.suspended }}</td>
                    <td [attr.data-label]="'OVERVIEW.COL_NEW' | translate" class="text-end tabular-nums">{{ r.newLast30Days }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="card">
            <app-bar-list title="OVERVIEW.BOOKINGS_BY_STATUS" column="OVERVIEW.COL_STATUS" [rows]="byStatus()" empty="OVERVIEW.NO_BOOKINGS" />
            <p class="mt-3 text-xs text-muted-foreground">{{ 'OVERVIEW.BOOKINGS_TOTAL' | translate: { count: s.bookings.total } }}</p>
          </div>
        </section>

        <section class="mt-8">
          <h2 class="section-title">{{ 'OVERVIEW.BREAKDOWNS' | translate }}</h2>
          <div class="mt-3 grid gap-6 lg:grid-cols-2">
            @for (b of breakdowns(); track b.key) {
              <div class="card">
                <app-bar-list [title]="'BREAKDOWN.' + b.key" [rows]="b.rows" />
              </div>
            }
          </div>
        </section>
      }
    }

    @if (!canStats && shortcuts().length) {
      <section class="mt-8">
        <h2 class="section-title">{{ 'OVERVIEW.SHORTCUTS' | translate }}</h2>
        <div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          @for (item of shortcuts(); track item.path) {
            <a [routerLink]="item.path" class="card flex items-center gap-3 p-4 hover:border-primary">
              <app-icon [name]="item.icon" />
              <span class="text-sm font-medium">{{ item.label | translate }}</span>
            </a>
          }
        </div>
      </section>
    }
  `,
})
export class OverviewPage {
  protected readonly session = inject(Session);
  protected readonly inbox = inject(InboxService);
  /** The period of the money (`?from=…&to=…`). */
  readonly from = input<string>();
  readonly to = input<string>();
  private readonly access = inject(Access);
  private readonly platform = inject(Platform);
  private readonly insights = inject(InsightsService);
  private readonly lang = currentLang();

  protected readonly canStats = this.access.can('STATS_VIEW');
  protected readonly stats = rxResource({ stream: () => (this.canStats ? this.insights.stats() : of(null)) });
  protected readonly s = computed(() => valueOf(this.stats) ?? null);
  protected readonly error = computed(() => (this.stats.error() ? errorKey(this.stats.error()) : ''));

  protected readonly tiles = computed(() => {
    const m = this.s()?.marketplace;
    if (!m) return [];
    return [
      { key: 'ARTISANS_LISTED', value: m.artisansListed },
      { key: 'GUIDES_CERTIFIED', value: m.guidesCertified },
      { key: 'GUIDES_LISTED', value: m.guidesListed },
      { key: 'PRODUCTS_PUBLISHED', value: m.productsPublished },
      { key: 'EXPERIENCES_PUBLISHED', value: m.experiencesPublished },
      { key: 'LANDMARKS', value: m.landmarks },
      { key: 'COOPERATIVES', value: m.cooperatives },
    ];
  });

  /** In the bookings' own order (their life), not ranked. */
  protected readonly byStatus = computed<BarRow[]>(() => {
    const by = this.s()?.bookings.byStatus ?? {};
    return BOOKING_STATUSES.map((status) => ({ key: status, label: 'BOOKING_STATUS.' + status, value: by[status] ?? 0 }));
  });

  protected readonly breakdowns = computed(() => {
    const b = this.s()?.breakdowns;
    if (!b) return [];
    const lang = this.lang();
    const rows = (bars: Bar[], label: (key: string) => string): BarRow[] =>
      [...bars].sort((x, y) => y.count - x.count).slice(0, 10).map((bar) => ({ key: bar.key, label: label(bar.key), value: bar.count }));
    return [
      { key: 'GUIDE_LANGUAGES', rows: rows(b.guideLanguages, (k) => languageName(k, lang)) },
      { key: 'CLIENT_NATIONALITIES', rows: rows(b.clientNationalities, (k) => countryName(k, lang)) },
      { key: 'ARTISAN_CRAFTS', rows: rows(b.artisanCrafts, (k) => 'CRAFT.' + k) },
      { key: 'PRODUCT_CATEGORIES', rows: rows(b.productCategories, (k) => 'PRODUCT_CATEGORY.' + k) },
      { key: 'EXPERIENCE_CATEGORIES', rows: rows(b.experienceCategories, (k) => 'EXPERIENCE_CATEGORY.' + k) },
    ];
  });

  protected readonly shortcuts = computed(() =>
    visibleNav(this.access.permissions(), this.session.role(), this.platform.disabled())
      .flatMap((s) => s.items)
      .filter((i) => i.path !== '/'),
  );

}
