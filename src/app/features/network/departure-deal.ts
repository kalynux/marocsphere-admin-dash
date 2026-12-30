import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Access } from '@core/auth/access';
import { Deal, Partner, SHARE_ROLES } from '@core/models/network';
import { NetworkService } from '@core/services/network.service';
import { DayPipe, MadPipe } from '@shared/ui/pipes';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { fromCentimes, toCentimes } from '@shared/utils/format';
import { valueOf } from '@shared/utils/resource';
import { NETWORK_ERRORS } from './network-errors';

/** Who sells a departure, who receives the group, how the price is shared, and what each traveller brought back. */
@Component({
  selector: 'app-departure-deal',
  imports: [FormsModule, RouterLink, TranslatePipe, DayPipe, MadPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (shown(); as d) {
      <section class="card space-y-4 text-sm">
        <h2 class="section-title">{{ 'NETWORK.DEAL' | translate }}</h2>
        @if (d.agency) { <p><a class="font-semibold text-primary hover:underline" [routerLink]="['/partners', d.agency.id]">{{ d.agency.name }}</a> · {{ (d.accepted ? 'NETWORK.ACCEPTED' : 'NETWORK.NOT_ACCEPTED') | translate }}</p> }
        <form class="space-y-4" (ngSubmit)="save()">
          <fieldset [disabled]="!canEdit()" class="space-y-4">
            <div class="grid gap-3 sm:grid-cols-2">
              <div><label class="label" for="agency">{{ 'PARTNER_KIND.AGENCY' | translate }}</label><select id="agency" name="agency" class="input" [(ngModel)]="agencyId"><option value="">—</option>@for (p of agencies(); track p.id) { <option [value]="p.id">{{ p.name }}</option> }</select></div>
              <div><label class="label" for="animator">{{ 'PARTNER_KIND.ANIMATOR' | translate }}</label><select id="animator" name="animator" class="input" [(ngModel)]="animatorId"><option value="">—</option>@for (p of animators(); track p.id) { <option [value]="p.id">{{ p.name }}</option> }</select></div>
            </div>
            <p class="hint">{{ 'NETWORK.READY_ONLY' | translate }}</p>
            <ul class="divide-y divide-border">
              @for (r of rows(); track r.role) {
                <li class="flex flex-wrap items-center gap-2 py-2">
                  <span class="min-w-32 grow font-semibold">{{ 'SHARE_ROLE.' + r.role | translate }}@if (r.paidOn) { <span class="block text-xs font-normal text-muted-foreground">{{ 'NETWORK.PAID_ON' | translate }} {{ r.paidOn | day }}</span> }</span>
                  <input class="input w-28" inputmode="decimal" placeholder="0" [name]="'amount-' + r.role" [attr.aria-label]="('SHARE_ROLE.' + r.role | translate) + ' (MAD)'" [disabled]="r.commission && !d.commissionsAllowed" [(ngModel)]="r.amount" /> MAD
                  <select class="input w-36" [name]="'per-' + r.role" [attr.aria-label]="'NETWORK.PER' | translate" [(ngModel)]="r.per"><option value="GROUP">{{ 'NETWORK.PER_GROUP' | translate }}</option><option value="PERSON">{{ 'NETWORK.PER_PERSON' | translate }}</option></select>
                  @if (!r.commission) { <label class="flex items-center gap-2"><input type="checkbox" [name]="'shown-' + r.role" [(ngModel)]="r.shown" /> {{ 'NETWORK.SHOWN' | translate }}</label> }
                </li>
              }
            </ul>
            @if (!d.commissionsAllowed) { <p class="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">{{ 'NETWORK.NO_COMMISSION' | translate }}</p> }
            <p class="hint">{{ 'NETWORK.SHOWN_HELP' | translate }}</p>
            @if (canEdit()) { <button type="submit" class="btn-primary" [disabled]="busy()">{{ 'COMMON.SAVE' | translate }}</button> }
          </fieldset>
        </form>
        <ul class="space-y-1">@for (b of [d.atMinimum, d.atMaximum]; track $index) { <li [class.text-red-700]="b.left < 0">{{ 'NETWORK.BALANCE' | translate: { count: b.people, income: (b.income | mad), out: (b.paidOut | mad), left: (b.left | mad) } }}</li> }</ul>
        @if (came().length) {
          <div><h3 class="font-semibold">{{ 'NETWORK.TRAVELLERS' | translate }}</h3>
            <ul class="mt-1 divide-y divide-border">@for (s of came(); track s.seatId) { <li class="py-2">{{ names()[s.seatId] || ('COMMON.CLOSED_ACCOUNT' | translate) }}@if (s.proposerName) { · {{ 'NETWORK.SENT_BY' | translate: { name: s.proposerName } }} }@if (s.present !== null) { · {{ 'NETWORK.CAME' | translate: { count: s.present } }} }
              @if (s.review; as v) { <span class="block">{{ v.rating }}/5 @if (!v.priceAsShown) { <strong class="text-red-700">{{ 'NETWORK.OTHER_PRICE' | translate }}</strong> } <span dir="auto" class="wrap-anywhere">{{ v.text }}</span></span> }</li> }</ul></div>
        }
        @if (d.receipts.length) {
          <div><h3 class="font-semibold">{{ 'NETWORK.RECEIPTS' | translate }}</h3>
            <ul class="mt-1 space-y-1">@for (r of d.receipts; track r.id) { <li><span class="font-mono text-xs" [class.line-through]="r.cancelledAt">{{ r.number }}</span> · {{ r.total | mad }}@if (r.cancelReason) { · <span dir="auto">{{ r.cancelReason }}</span> }</li> }</ul></div>
        }
      </section>
    } @else if (res.error()) { <p class="field-error">{{ error() | translate }}</p> }
  `,
})
export class DepartureDeal {
  private readonly network = inject(NetworkService);
  private readonly toasts = inject(Toasts);
  private readonly access = inject(Access);

  readonly id = input.required<string>();
  /** The travellers' names, by seat. */
  readonly names = input<Record<string, string | null>>({});

  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.network.deal(params) });
  protected readonly shown = linkedSignal<Deal | null>(() => valueOf(this.res) ?? null);
  private readonly allAgencies = rxResource({ stream: () => this.network.partners({ kind: 'AGENCY', limit: 100 }) });
  private readonly allAnimators = rxResource({ stream: () => this.network.partners({ kind: 'ANIMATOR', limit: 100 }) });
  /** Those the API accepts, and the one already chosen. */
  protected readonly agencies = computed(() => ready(valueOf(this.allAgencies)?.items, this.shown()?.agency, (p) => !!p.licenceVerifiedOn));
  protected readonly animators = computed(() => ready(valueOf(this.allAnimators)?.items, this.shown()?.animator, (p) => !!p.trainedOn));
  protected readonly came = computed(() => this.shown()?.seats.filter((s) => s.proposerName || s.present !== null || s.review) ?? []);
  protected readonly agencyId = linkedSignal(() => this.shown()?.agency?.id ?? '');
  protected readonly animatorId = linkedSignal(() => this.shown()?.animator?.id ?? '');
  protected readonly rows = linkedSignal(() =>
    SHARE_ROLES.map((role) => {
      const s = this.shown()?.shares.find((x) => x.role === role);
      return {
        role, commission: role === 'PROPOSER' || role === 'PLATFORM', amount: s?.amount ? fromCentimes(s.amount) : '',
        per: s?.per ?? (role === 'GUIDE' || role === 'ANIMATOR' ? 'GROUP' as const : 'PERSON' as const), shown: s?.shown ?? false, paidOn: s?.paidOn ?? null,
      };
    }),
  );
  protected readonly canEdit = computed(() => this.access.can('COOPERATIVES_EDIT'));
  protected readonly busy = signal(false);
  protected readonly error = computed(() => errorKey(this.res.error()));

  protected save(): void {
    const rows = this.rows().filter((r) => String(r.amount).trim());
    const shares = rows.map((r) => ({ role: r.role, amount: toCentimes(r.amount), per: r.per, shown: r.shown }));
    if (shares.some((s) => s.amount === null)) {
      this.toasts.error('DEPARTURES.PRICE_INVALID');
      return;
    }
    this.busy.set(true);
    this.network.writeDeal(this.id(), { agencyId: this.agencyId() || null, animatorId: this.animatorId() || null, shares: shares.map((s) => ({ ...s, amount: s.amount! })) }).subscribe({
      next: (d) => {
        this.busy.set(false);
        this.shown.set(d);
        this.toasts.success('COMMON.SAVED');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.toasts.error(errorKey(e, NETWORK_ERRORS));
      },
    });
  }
}

function ready(all: Partner[] | undefined, chosen: Partner | null | undefined, papers: (p: Partner) => boolean): Partner[] {
  const list = (all ?? []).filter((p) => !p.suspendedAt && papers(p));
  return chosen && !list.some((p) => p.id === chosen.id) ? [chosen, ...list] : list;
}
