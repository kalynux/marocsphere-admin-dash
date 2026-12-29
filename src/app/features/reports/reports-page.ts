import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { REPORT_ITEM_TYPES, REPORT_REASONS, ReportCaseRow } from '@core/models/report';
import { ReportsService } from '@core/services/reports.service';
import { FilterChip } from '@shared/ui/filter-chip';
import { Pager } from '@shared/ui/pager';
import { WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { TableRoles } from '@shared/ui/table-roles';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { reportActionClasses } from '@shared/utils/status-styles';

/** The items people reported, one case per item: the open ones, longest wait first, or the decided ones. */
@Component({
  selector: 'app-reports-page',
  imports: [FormsModule, RouterLink, TranslatePipe, FilterChip, Pager, StateView, StatusBadge, WhenPipe, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'REPORTS.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'REPORTS.SUBTITLE' | translate }}</p>
    <div class="mt-5 flex flex-wrap items-center gap-2">
      <button type="button" class="chip" [class.chip-active]="open() !== 'false'" [attr.aria-pressed]="open() !== 'false'" (click)="set({ open: '' })">{{ 'REPORTS.OPEN' | translate }}</button>
      <button type="button" class="chip" [class.chip-active]="open() === 'false'" [attr.aria-pressed]="open() === 'false'" (click)="set({ open: 'false' })">{{ 'REPORTS.DECIDED' | translate }}</button>
      <select id="type" class="input w-auto" [ngModel]="itemType() ?? ''" (ngModelChange)="set({ itemType: $event })" [attr.aria-label]="'REPORTS.TYPE' | translate">
        <option value="">{{ 'REPORTS.ANY_TYPE' | translate }}</option>
        @for (t of types; track t) { <option [value]="t">{{ 'REPORT_ITEM.' + t | translate }}</option> }
      </select>
      <select class="input w-auto max-w-full" [ngModel]="reason() ?? ''" (ngModelChange)="set({ reason: $event })" [attr.aria-label]="'REPORTS.REASON' | translate">
        <option value="">{{ 'REPORTS.ANY_REASON' | translate }}</option>
        @for (r of reasons; track r) { <option [value]="r">{{ 'REPORT_REASON.' + r | translate }}</option> }
      </select>
      @if (ownerUserId()) { <app-filter-chip label="REPORTS.FILTER_OWNER" [value]="ownerUserId()!" (clear)="set({ ownerUserId: '' })" /> }
    </div>
    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" [message]="filtered() ? 'LISTINGS.NO_MATCH' : open() === 'false' ? 'REPORTS.NONE_DECIDED' : 'REPORTS.NONE_OPEN'" />
      } @else {
        <div class="table-card">
          <table class="table @max-2xl:table-stack">
            <thead>
              <tr>
                <th>{{ 'REPORTS.COL_ITEM' | translate }}</th>
                <th>{{ 'REPORTS.COL_OWNER' | translate }}</th>
                <th>{{ 'REPORTS.COL_REASONS' | translate }}</th>
                <th>{{ (open() === 'false' ? 'REPORTS.COL_DECISION' : 'REPORTS.COL_SINCE') | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (c of list.items(); track c.id) {
                <tr class="cursor-pointer hover:bg-muted/50" tabindex="-1" [routerLink]="['/reports', c.id]">
                  <td class="cell-title">
                    <a [routerLink]="['/reports', c.id]" class="font-semibold hover:text-primary">{{ c.title || ('REPORT_ITEM.' + c.itemType | translate) }}</a>
                    <p class="text-xs text-muted-foreground">
                      @if (c.title) { {{ 'REPORT_ITEM.' + c.itemType | translate }} · }
                      {{ 'REPORTS.COUNT' | translate: { count: c.reportCount } }}
                    </p>
                  </td>
                  <td [attr.data-label]="'REPORTS.COL_OWNER' | translate">
                    {{ c.owner.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}
                    @if (c.owner.role) { <p class="text-xs text-muted-foreground">{{ 'ROLES.' + c.owner.role | translate }}</p> }
                  </td>
                  <td [attr.data-label]="'REPORTS.COL_REASONS' | translate">
                    <ul>@for (r of c.reasons; track r) { <li>{{ 'REPORT_REASON.' + r | translate }}</li> }</ul>
                  </td>
                  <td [attr.data-label]="(open() === 'false' ? 'REPORTS.COL_DECISION' : 'REPORTS.COL_SINCE') | translate">
                    @if (c.decision; as d) {
                      <app-badge [tone]="actionClasses(d.action)">{{ 'REPORT_ACTION.' + d.action | translate }}</app-badge>
                      <p class="mt-1 text-xs text-muted-foreground">{{ d.at | when }}</p>
                    } @else {
                      {{ c.firstReportedAt | when }}
                      @if (c.reportCount > 1) { <p class="text-xs text-muted-foreground">{{ 'REPORTS.LATEST' | translate: { at: (c.lastReportedAt | when) } }}</p> }
                    }
                  </td>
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
export class ReportsPage {
  private readonly service = inject(ReportsService);
  private readonly router = inject(Router);

  /** `false` for the decided ones. */
  readonly open = input<string>();
  readonly itemType = input<string>();
  readonly reason = input<string>();
  readonly ownerUserId = input<string>();

  protected readonly types = REPORT_ITEM_TYPES;
  protected readonly reasons = REPORT_REASONS;
  protected readonly actionClasses = reportActionClasses;
  protected readonly filtered = computed(() => !!(this.itemType() || this.reason() || this.ownerUserId()));
  protected readonly list = new PagedList<ReportCaseRow>(
    (q) => this.service.list(q),
    () => ({ open: this.open() === 'false' ? 'false' : 'true', itemType: this.itemType(), reason: this.reason(), ownerUserId: this.ownerUserId() }),
  );

  constructor() {
    effect(() => {
      this.open();
      this.itemType();
      this.reason();
      this.ownerUserId();
      untracked(() => this.list.load());
    });
  }

  protected set(change: Record<string, string>): void {
    setQuery(this.router, change);
  }
}
