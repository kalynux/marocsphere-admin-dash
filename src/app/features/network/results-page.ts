import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { NetworkService } from '@core/services/network.service';
import { Icon } from '@shared/ui/icon';
import { MadPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { TableRoles } from '@shared/ui/table-roles';
import { errorKey } from '@shared/utils/errors';
import { today } from '@shared/utils/period';
import { valueOf } from '@shared/utils/resource';

/** What the departures between two days gave: the numbers to show a partner or the ministry, and nothing guessed. */
@Component({
  selector: 'app-results-page',
  imports: [FormsModule, RouterLink, TranslatePipe, Icon, MadPipe, StateView, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/partners" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'NETWORK.TITLE' | translate }}</a>
    <h1 class="page-title mt-2">{{ 'NETWORK.RESULTS' | translate }}</h1>
    <p class="mt-1 max-w-2xl text-sm text-muted-foreground">{{ 'NETWORK.RESULTS_HELP' | translate }}</p>
    <div class="mt-4 flex flex-wrap gap-3">
      <div><label class="label" for="from">{{ 'NETWORK.FROM' | translate }}</label><input id="from" type="date" class="input" [ngModel]="from()" (ngModelChange)="from.set($event)" /></div>
      <div><label class="label" for="to">{{ 'NETWORK.TO' | translate }}</label><input id="to" type="date" class="input" [ngModel]="to()" (ngModelChange)="to.set($event)" /></div>
    </div>
    @if (shown(); as r) {
      <dl class="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        @for (n of numbers(); track n.key) { <div class="card flex flex-col-reverse justify-end"><dt class="text-sm text-muted-foreground">{{ n.key | translate }}</dt><dd class="text-2xl font-semibold">{{ n.value }}</dd></div> }
        <div class="card flex flex-col-reverse justify-end"><dt class="text-sm text-muted-foreground">{{ 'NETWORK.R_RECEIVED' | translate: { count: r.receipts } }}</dt><dd class="text-2xl font-semibold">{{ r.received | mad }}</dd></div>
      </dl>
      @if (r.partners.length) {
        <div class="table-card mt-6"><table class="table @max-3xl:table-stack">
          <thead><tr><th class="w-2/5">{{ 'NETWORK.NAME' | translate }}</th><th>{{ 'NETWORK.KIND' | translate }}</th><th>{{ 'NETWORK.R_DEPARTURES' | translate }}</th><th>{{ 'NETWORK.R_PEOPLE' | translate }}</th><th>{{ 'NETWORK.R_PRESENT' | translate }}</th></tr></thead>
          <tbody>@for (p of r.partners; track p.id) { <tr>
            <td class="cell-title"><a [routerLink]="['/partners', p.id]" class="font-semibold text-primary hover:underline" dir="auto">{{ p.name }}</a></td>
            <td [attr.data-label]="'NETWORK.KIND' | translate">{{ 'PARTNER_KIND.' + p.kind | translate }}</td>
            <td [attr.data-label]="'NETWORK.R_DEPARTURES' | translate">{{ p.departures }}</td>
            <td [attr.data-label]="'NETWORK.R_PEOPLE' | translate">{{ p.people }}</td>
            <td [attr.data-label]="'NETWORK.R_PRESENT' | translate">{{ p.present }}</td></tr> }</tbody>
        </table></div>
      }
    } @else if (res.error()) { <div class="mt-4"><app-state kind="error" [message]="error()" (retry)="res.reload()" /></div> }
    @else { <app-state kind="loading" /> }
  `,
})
export class ResultsPage {
  private readonly network = inject(NetworkService);
  protected readonly from = signal(shift(today(), -30));
  protected readonly to = signal(shift(today(), 30));
  protected readonly res = rxResource({
    params: () => (this.from() && this.to() ? { from: this.from(), to: this.to() } : undefined),
    stream: ({ params }) => this.network.results(params.from, params.to),
  });
  protected readonly shown = computed(() => valueOf(this.res) ?? null);
  protected readonly error = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));
  protected readonly numbers = computed(() => {
    const r = this.shown();
    return r ? [
      { key: 'NETWORK.R_DEPARTURES', value: r.departures },
      { key: 'NETWORK.R_GUARANTEED', value: r.guaranteed },
      { key: 'NETWORK.R_CANCELLED', value: r.cancelled },
      { key: 'NETWORK.R_PEOPLE', value: r.people },
      { key: 'NETWORK.R_PRESENT', value: r.present },
      { key: 'NETWORK.R_PAID', value: `${r.sharesPaid} / ${r.sharesToPay}` },
      { key: 'NETWORK.R_REVIEWS', value: r.averageRating === null ? '—' : `${r.averageRating.toFixed(1)} / 5 (${r.reviews})` },
      { key: 'NETWORK.R_PRICE', value: r.priceDifferences },
      { key: 'NETWORK.R_REPORTS', value: r.openReports },
      { key: 'NETWORK.R_PASSPORTS', value: r.passports },
    ] : [];
  });
}

function shift(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
