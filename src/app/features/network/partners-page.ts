import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Access } from '@core/auth/access';
import { PARTNER_KINDS, Partner, PartnerReport } from '@core/models/network';
import { NetworkService } from '@core/services/network.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { DayPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { TableRoles } from '@shared/ui/table-roles';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { PartnerApplications } from './partner-applications';

/** The hosts, ambassadors, animators and agencies, and what they reported that staff still have to look at. */
@Component({
  selector: 'app-partners-page',
  imports: [FormsModule, RouterLink, TranslatePipe, DayPipe, Icon, Pager, PartnerApplications, ReasonDialog, StateView, TableRoles, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="max-w-2xl">
        <h1 class="page-title">{{ 'NETWORK.TITLE' | translate }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ 'NETWORK.SUBTITLE' | translate }}</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <a routerLink="/partners/results" class="btn-secondary"><app-icon name="chart" [size]="16" /> {{ 'NETWORK.RESULTS' | translate }}</a>
        @if (canEdit()) { <a routerLink="/partners/new" class="btn-primary"><app-icon name="plus" [size]="16" /> {{ 'NETWORK.NEW' | translate }}</a> }
      </div>
    </div>
    <app-partner-applications />
    @if (reports.items().length) {
      <section class="card mt-5">
        <h2 class="section-title">{{ 'NETWORK.REPORTS' | translate: { count: reports.meta()?.total ?? 0 } }}</h2>
        <ul class="mt-2 divide-y divide-border text-sm">
          @for (r of reports.items(); track r.id) {
            <li class="flex flex-wrap items-start justify-between gap-3 py-3">
              <span class="min-w-0"><span class="block whitespace-pre-line wrap-anywhere" dir="auto">{{ r.text }}</span>
                <span class="mt-1 block text-xs text-muted-foreground">{{ r.partnerName }} · {{ r.createdAt | when }} · <a class="text-primary hover:underline" [routerLink]="['/departures', r.departureId]">{{ r.departureTitle }}@if (r.departureDate) { , {{ r.departureDate | day }} }</a>@if (r.departurePaused) { · {{ 'NETWORK.PAUSED' | translate }} }</span></span>
              @if (canEdit()) { <button type="button" class="btn-secondary" (click)="refused.set(''); closing.set(r)">{{ 'NETWORK.CLOSE_REPORT' | translate }}</button> }
            </li>
          }
        </ul>
        <app-pager [meta]="reports.meta()" (go)="reports.load($event)" />
      </section>
    }
    <form class="mt-5 flex flex-wrap gap-2" (ngSubmit)="search()" role="search">
      <input name="q" class="input w-56" [placeholder]="'NETWORK.SEARCH' | translate" [attr.aria-label]="'NETWORK.SEARCH' | translate" [(ngModel)]="text" />
      <select name="kind" class="input w-48" [attr.aria-label]="'NETWORK.KIND' | translate" [ngModel]="kind() ?? ''" (ngModelChange)="filter($event)">
        <option value="">{{ 'NETWORK.ALL_KINDS' | translate }}</option>
        @for (k of kinds; track k) { <option [value]="k">{{ 'PARTNER_KIND.' + k | translate }}</option> }
      </select>
      <button type="submit" class="btn-secondary" [attr.aria-label]="'COMMON.SEARCH' | translate"><app-icon name="search" [size]="18" /></button>
    </form>
    <div class="mt-4">
      @if (list.loading()) { <app-state kind="loading" /> }
      @else if (list.error()) { <app-state kind="error" [message]="list.error()" (retry)="list.reload()" /> }
      @else if (!list.items().length) { <app-state kind="empty" [message]="q() || kind() ? 'LISTINGS.NO_MATCH' : 'NETWORK.NONE'" /> }
      @else {
        <div class="table-card">
          <table class="table @max-3xl:table-stack">
            <thead><tr><th class="w-2/5">{{ 'NETWORK.NAME' | translate }}</th><th>{{ 'NETWORK.KIND' | translate }}</th><th>{{ 'NETWORK.CODE' | translate }}</th><th>{{ 'LISTINGS.COL_STATE' | translate }}</th></tr></thead>
            <tbody>
              @for (p of list.items(); track p.id) {
                <tr>
                  <td class="cell-title"><a [routerLink]="['/partners', p.id]" dir="auto" class="font-semibold wrap-anywhere text-primary hover:underline">{{ p.name }}</a> · {{ p.city }}</td>
                  <td [attr.data-label]="'NETWORK.KIND' | translate">{{ 'PARTNER_KIND.' + p.kind | translate }}</td>
                  <td [attr.data-label]="'NETWORK.CODE' | translate"><span class="font-mono text-xs">{{ p.code }}</span></td>
                  <td [attr.data-label]="'LISTINGS.COL_STATE' | translate">{{ (p.suspendedAt ? 'NETWORK.SUSPENDED' : p.hasLink ? 'NETWORK.ACTIVE' : 'NETWORK.NO_LINK') | translate }}
                    @if (canEdit() && !p.hasLink && !p.suspendedAt) { <a [routerLink]="['/partners', p.id]" class="ms-2 whitespace-nowrap font-semibold text-primary hover:underline">{{ 'NETWORK.FIRST_LINK' | translate }}</a> }</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>
    @if (closing()) { <app-reason-dialog title="NETWORK.CLOSE_REPORT" text="NETWORK.CLOSE_TEXT" action="NETWORK.CLOSE_REPORT" hint="NETWORK.STAFF_ONLY" [needsReason]="true" [error]="refused()" [busy]="busy()" (confirm)="close($event)" (cancel)="closing.set(null)" /> }
  `,
})
export class PartnersPage {
  private readonly network = inject(NetworkService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);
  private readonly access = inject(Access);

  readonly q = input<string>();
  readonly kind = input<string>();
  protected readonly kinds = PARTNER_KINDS;
  protected text = '';
  protected readonly canEdit = computed(() => this.access.can('COOPERATIVES_EDIT'));
  protected readonly list = new PagedList<Partner>((query) => this.network.partners(query), () => ({ q: this.q(), kind: this.kind() }));
  protected readonly reports = new PagedList<PartnerReport>((query) => this.network.reports(query), () => ({ open: true }), 10);
  protected readonly closing = signal<PartnerReport | null>(null);
  protected readonly refused = signal<Message>('');
  protected readonly busy = signal(false);

  constructor() {
    this.reports.load();
    effect(() => {
      this.q();
      this.kind();
      untracked(() => {
        this.text = this.q() ?? '';
        this.list.load();
      });
    });
  }

  protected search(): void {
    setQuery(this.router, { q: this.text.trim() });
  }

  protected filter(kind: string): void {
    setQuery(this.router, { kind });
  }

  protected close(text: string): void {
    this.busy.set(true);
    this.network.closeReport(this.closing()!.id, text).subscribe({
      next: () => {
        this.busy.set(false);
        this.closing.set(null);
        this.reports.load();
        this.toasts.success('NETWORK.REPORT_CLOSED');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.refused.set(errorKey(e));
      },
    });
  }
}
