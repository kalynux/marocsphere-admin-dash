import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { TEAM_VIEW } from '@core/auth/nav';
import { ReportCase } from '@core/models/report';
import { ReportsService } from '@core/services/reports.service';
import { Icon } from '@shared/ui/icon';
import { WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';
import { accountStatusClasses, reportActionClasses, reportStateClasses } from '@shared/utils/status-styles';
import { Stars } from '../reviews/stars';
import { ReportedConversation } from './reported-conversation';

type Decision = 'dismiss' | 'hide' | 'suspend';

const PLACES = { CLIENT: 'clients', ARTISAN: 'artisans', GUIDE: 'guides' } as const;

/**
 * One reported item: its words as they were reported, where it stands now, who made it, who
 * reported it and why. Staff decide once for everybody: nothing wrong, hide the item, or suspend
 * the account of its owner. A decision is not changed here.
 */
@Component({
  selector: 'app-report-page',
  imports: [RouterLink, TranslatePipe, Icon, ReasonDialog, ReportedConversation, Stars, StateView, StatusBadge, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/reports" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'REPORTS.TITLE' | translate }}</a>
    @if (c(); as c) {
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="page-title flex flex-wrap items-center gap-2">
            {{ 'REPORT_ITEM.' + c.itemType | translate }}
            @if (c.itemState) { <app-badge [tone]="stateClasses(c.itemState)">{{ (hiddenPost() ? 'REPORT.POST_STATE_HIDDEN' : 'REPORT_STATE.' + c.itemState) | translate }}</app-badge> }
          </h1>
          <p class="mt-1 text-sm text-muted-foreground">
            {{ 'REPORTS.COUNT' | translate: { count: c.reportCount } }} · {{ 'REPORT.SINCE' | translate: { at: (c.firstReportedAt | when) } }}
          </p>
        </div>
        @if (c.open) {
          <div class="flex flex-wrap gap-2">
            @if (access.can('REPORTS_HANDLE')) { <button type="button" class="btn-ghost" (click)="ask('dismiss')">{{ 'REPORT.DISMISS' | translate }}</button> }
            @if (canHide()) { <button type="button" class="btn-secondary" (click)="ask('hide')">{{ 'REPORT.HIDE' | translate }}</button> }
            @if (canSuspend()) { <button type="button" class="btn-danger" (click)="ask('suspend')">{{ 'REPORT.SUSPEND' | translate }}</button> }
          </div>
        }
      </div>

      @if (c.decision; as d) {
        <section class="mt-4 rounded-lg bg-muted px-4 py-3 text-sm">
          <p class="flex flex-wrap items-center gap-2 font-semibold">
            <app-badge [tone]="actionClasses(d.action)">{{ 'REPORT_ACTION.' + d.action | translate }}</app-badge>
            {{ 'REPORT.DECIDED' | translate: { at: (d.at | when) } }}
          </p>
          @if (d.reason) { <p class="mt-2 whitespace-pre-line break-words">“{{ d.reason }}”</p> }
          <p class="mt-1 text-muted-foreground">{{ (d.action === 'DISMISSED' ? 'REPORT.TOLD_NO_PROBLEM' : 'REPORT.TOLD_ACTION') | translate }}</p>
          @if (access.canAny(...teamView)) { <a class="mt-1 inline-block font-semibold text-primary hover:underline" [routerLink]="['/team', d.byUserId]">{{ 'REPORT.DECIDED_BY' | translate }}</a> }
        </section>
      }
      @if (hiddenPost() && c.open) {
        <div class="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p class="font-semibold">{{ 'REPORT.POST_HIDDEN' | translate }}</p>
          <p class="mt-1">{{ 'REPORT.POST_HIDDEN_TEXT' | translate }}</p>
        </div>
      }
      @if (c.erasedAt) { <p class="mt-4 rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">{{ 'REPORT.ERASED' | translate: { at: (c.erasedAt | when) } }}</p> }

      <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div class="min-w-0 space-y-6 lg:col-span-2">
          <section class="card">
            <h2 class="section-title">{{ 'REPORT.AS_REPORTED' | translate }}</h2>
            @if (itemLink(); as link) {
              <a class="mt-1 inline-block text-sm font-semibold text-primary hover:underline" [routerLink]="link">{{ 'REPORT.OPEN_ITEM' | translate }}</a>
            }
            @if (c.textWithheld) {
              <p class="mt-2 text-sm text-muted-foreground">{{ 'REPORT.WITHHELD' | translate }}</p>
            } @else if (!c.copies.length) {
              @if (!c.erasedAt) { <p class="mt-2 text-sm text-muted-foreground">{{ 'REPORT.NO_TEXT' | translate }}</p> }
            } @else {
              @if (c.copies.length > 1) { <p class="hint">{{ 'REPORT.VERSIONS' | translate: { count: c.copies.length } }}</p> }
              <div class="mt-3 space-y-3">
                @for (copy of c.copies; track $index) {
                  <blockquote class="rounded-lg border border-border p-3 text-sm">
                    @if (copy.rating) { <app-stars [rating]="copy.rating" /> }
                    @if (copy.title) { <p class="font-semibold break-words" dir="auto">{{ copy.title }}</p> }
                    @if (copy.text) { <p class="mt-1 whitespace-pre-line wrap-anywhere" dir="auto">{{ copy.text }}</p> }
                  </blockquote>
                }
              </div>
            }
            @if (c.itemType === 'POST' && !c.erasedAt) { <p class="hint">{{ 'REPORT.POST_PHOTOS' | translate }}</p> }
          </section>

          @if (c.itemType === 'MESSAGE' && c.open && access.can('REPORTED_CONVERSATIONS_VIEW')) {
            <app-reported-conversation [caseId]="c.id" [messageId]="c.itemId" (closed)="decidedMeanwhile()" />
          }

          <section class="card">
            <h2 class="section-title">{{ 'REPORT.REPORTS' | translate }}</h2>
            <ul class="mt-2 divide-y divide-border">
              @for (r of c.reports; track $index) {
                <li class="py-3 text-sm">
                  <p class="font-semibold">{{ 'REPORT_REASON.' + r.reason | translate }}</p>
                  @if (r.note) { <p class="mt-1 whitespace-pre-line break-words">“{{ r.note }}”</p> }
                  <p class="mt-1 break-words text-xs text-muted-foreground">
                    {{ r.reporter.name || ('COMMON.CLOSED_ACCOUNT' | translate) }} · {{ 'ROLES.' + r.reporter.role | translate }}{{ r.reporter.email ? ' · ' + r.reporter.email : '' }} · {{ r.createdAt | when }}
                  </p>
                </li>
              }
            </ul>
            <p class="hint">{{ 'REPORT.OWNER_NOT_TOLD' | translate }}</p>
          </section>
        </div>

        <section class="card self-start">
          <h2 class="section-title">{{ 'REPORT.OWNER' | translate }}</h2>
          <p class="mt-2 flex flex-wrap items-center gap-2 font-medium">
            {{ c.owner.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}
            @if (c.owner.status) { <app-badge [tone]="accountClasses(c.owner.status)">{{ 'ACCOUNT_STATUS.' + c.owner.status | translate }}</app-badge> }
          </p>
          <p class="break-words text-sm text-muted-foreground">{{ c.owner.role ? ('ROLES.' + c.owner.role | translate) : '' }}{{ c.owner.email ? ' · ' + c.owner.email : '' }}</p>
          @if (ownerLink(); as link) { <a class="mt-2 block text-sm font-semibold text-primary hover:underline" [routerLink]="link">{{ 'COMMON.OPEN_ACCOUNT' | translate }}</a> }
          <a class="mt-1 block text-sm font-semibold text-primary hover:underline" routerLink="/reports" [queryParams]="{ ownerUserId: c.owner.userId }">{{ 'REPORT.ALL_ABOUT_OWNER' | translate }}</a>
        </section>
      </div>

      @switch (asking()) {
        @case ('dismiss') {
          <app-reason-dialog title="REPORT.DISMISS_TITLE" [text]="hiddenPost() ? 'REPORT.DISMISS_POST_TEXT' : 'REPORT.DISMISS_TEXT'" action="REPORT.DISMISS" hint="COMMON.STAFF_READ" [askReason]="true" [error]="refused()" [busy]="busy()" (confirm)="decide('dismiss', $event)" (cancel)="asking.set(null)" />
        }
        @case ('hide') {
          <app-reason-dialog title="REPORT.HIDE_TITLE" [text]="c.itemState === 'DELETED' ? 'REPORT.HIDE_DELETED' : hiddenPost() ? 'REPORT.HIDE_POST_TEXT' : 'REPORT.HIDE_TEXT'" action="REPORT.HIDE" hint="REPORT.AUTHOR_READS" [needsReason]="true" [error]="refused()" [busy]="busy()" (confirm)="decide('hide', $event)" (cancel)="asking.set(null)" />
        }
        @case ('suspend') {
          <app-reason-dialog title="REPORT.SUSPEND_TITLE" [text]="c.owner.status !== 'ENABLED' ? 'REPORT.SUSPEND_ALREADY' : c.itemType === 'POST' ? 'REPORT.SUSPEND_POST_TEXT' : 'REPORT.SUSPEND_TEXT'" [params]="{ name: c.owner.name || '' }" action="REPORT.SUSPEND" hint="COMMON.STAFF_READ" [askReason]="true" [danger]="true" [error]="refused()" [busy]="busy()" (confirm)="decide('suspend', $event)" (cancel)="asking.set(null)">
            @if (c.itemType === 'REVIEW') { <p class="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{{ 'REPORT.REVIEW_STAYS' | translate }}</p> }
          </app-reason-dialog>
        }
      }
    } @else if (missing()) {
      <div class="mt-4"><app-state kind="empty" message="REPORT.NOT_FOUND" /></div>
    } @else if (res.error()) {
      <div class="mt-4"><app-state kind="error" [message]="error()" (retry)="res.reload()" /></div>
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class ReportPage {
  protected readonly access = inject(Access);
  private readonly service = inject(ReportsService);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();

  /** Read once: each reading of a reported message is in the audit log. */
  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.service.get(params) });
  protected readonly c = linkedSignal<ReportCase | null>(() => valueOf(this.res) ?? null);
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
  protected readonly error = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));

  protected readonly canHide = computed(() => {
    const type = this.c()?.itemType;
    if (!this.access.can('REPORTS_HANDLE')) return false;
    if (type === 'REVIEW') return this.access.can('REVIEWS_MODERATE');
    if (type === 'POST' || type === 'TRIP' || type === 'TRIP_MESSAGE') return this.access.can('COMMUNITY_MODERATE');
    return (type === 'PRODUCT' || type === 'EXPERIENCE') && this.access.can('CATALOG_MODERATE');
  });
  /** Off the site already: its reports hid it by themselves, or a colleague did on its page. */
  protected readonly hiddenPost = computed(() => this.c()?.itemType === 'POST' && this.c()?.itemState === 'HIDDEN');
  protected readonly canSuspend = computed(() => this.access.can('REPORTS_HANDLE') && this.access.can('ACCOUNTS_SUSPEND'));

  protected readonly ownerLink = computed(() => {
    const owner = this.c()?.owner;
    const place = PLACES[owner?.role as keyof typeof PLACES];
    return place && owner?.profileId && this.access.can('ACCOUNTS_VIEW') ? ['/accounts', place, owner.profileId] : null;
  });
  /** The page of the item as it is today, where the member may open it. A message has none. */
  protected readonly itemLink = computed(() => {
    const c = this.c();
    switch (c?.itemType) {
      case 'PRODUCT':
        return this.access.can('CATALOG_VIEW') ? ['/products', c.itemId] : null;
      case 'EXPERIENCE':
        return this.access.can('CATALOG_VIEW') ? ['/experiences', c.itemId] : null;
      case 'ARTISAN':
        return this.access.can('ACCOUNTS_VIEW') ? ['/accounts', 'artisans', c.itemId] : null;
      case 'GUIDE':
        return this.access.can('ACCOUNTS_VIEW') ? ['/accounts', 'guides', c.itemId] : null;
      case 'REVIEW':
        return this.access.can('REVIEWS_VIEW') && c.itemState !== 'DELETED' ? ['/reviews', c.itemId] : null;
      case 'POST':
        return this.access.can('COMMUNITY_VIEW') && c.itemState !== 'DELETED' ? ['/posts', c.itemId] : null;
      case 'TRIP':
        return this.access.can('COMMUNITY_VIEW') && c.itemState !== 'DELETED' ? ['/trips', c.itemId] : null;
      default:
        return null;
    }
  });

  protected readonly asking = signal<Decision | null>(null);
  protected readonly refused = signal<Message>('');
  protected readonly busy = signal(false);
  protected readonly teamView = TEAM_VIEW;
  protected readonly stateClasses = reportStateClasses;
  protected readonly actionClasses = reportActionClasses;
  protected readonly accountClasses = accountStatusClasses;

  protected ask(decision: Decision): void {
    this.refused.set('');
    this.asking.set(decision);
  }

  protected decide(decision: Decision, reason: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.refused.set('');
    this.service[decision](this.id(), reason).subscribe({
      next: (c) => {
        this.busy.set(false);
        this.asking.set(null);
        this.c.set(c);
        this.toasts.success('REPORT.DONE');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        const code = ApiError.from(e).code;
        const wrong = fieldErrors(e)['reason'];
        if (wrong || code === 'CONFLICT') {
          this.refused.set(wrong || 'LISTING.CHANGED_MEANWHILE');
          return;
        }
        if (code === 'REPORT_CASE_DECIDED') {
          this.decidedMeanwhile();
          return;
        }
        this.asking.set(null);
        this.toasts.error(errorKey(e, { REPORT_NOT_HIDEABLE: 'REPORT.NOT_HIDEABLE' }));
      },
    });
  }

  /** A colleague was faster: show what they decided. */
  protected decidedMeanwhile(): void {
    this.asking.set(null);
    this.toasts.error('REPORT.ALREADY_DECIDED');
    this.service.refresh();
    this.res.reload();
  }
}
