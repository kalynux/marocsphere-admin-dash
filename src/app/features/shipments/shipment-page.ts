import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { Shipment } from '@core/models/admin';
import { OperationsService } from '@core/services/operations.service';
import { Icon } from '@shared/ui/icon';
import { DayPipe, ReasonPipe, WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { valueOf } from '@shared/utils/resource';
import { shipmentStatusClasses } from '@shared/utils/status-styles';

/** One parcel and its tracking. Staff may ask the carrier again instead of waiting for the next poll. */
@Component({
  selector: 'app-shipment-page',
  imports: [RouterLink, TranslatePipe, Icon, DayPipe, ReasonPipe, WhenPipe, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/shipments" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'SHIPMENTS.TITLE' | translate }}</a>
    @if (s(); as s) {
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="page-title flex flex-wrap items-center gap-2">
            <span class="font-mono">{{ s.trackingNumber }}</span>
            <app-badge [tone]="statusClasses(s.status)">{{ 'SHIPMENT_STATUS.' + s.status | translate }}</app-badge>
          </h1>
          <p class="mt-1 text-sm text-muted-foreground">{{ s.carrier }} · {{ s.service }} · <a class="font-semibold text-primary hover:underline" [routerLink]="['/orders', s.orderId]">{{ s.orderReference }}</a></p>
        </div>
        @if (access.can('SHIPMENTS_MANAGE') && s.status !== 'DELIVERED' && s.status !== 'RETURNED') {
          <button type="button" class="btn-secondary" [disabled]="busy()" (click)="refresh()"><app-icon name="refresh" [size]="18" /> {{ 'SHIPMENT.REFRESH' | translate }}</button>
        }
      </div>
      <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section class="card lg:col-span-2">
          <h2 class="section-title">{{ 'SHIPMENT.EVENTS' | translate }}</h2>
          @if (!events().length) {
            <p class="mt-2 text-sm text-muted-foreground">{{ 'SHIPMENT.NO_EVENTS' | translate }}</p>
          } @else {
            <ol class="mt-3 space-y-3 border-s border-border ps-4">
              @for (e of events(); track $index) {
                <li class="text-sm">
                  <p class="font-medium">{{ 'SHIPMENT_STATUS.' + e.status | translate }}</p>
                  <p class="text-xs text-muted-foreground">{{ e.at | when }}{{ e.location ? ' · ' + e.location : '' }}</p>
                  @if (e.description) { <p class="text-muted-foreground">{{ e.description | reason }}</p> }
                </li>
              }
            </ol>
          }
        </section>
        <section class="card">
          <h2 class="section-title">{{ 'SHIPMENT.PARCEL' | translate }}</h2>
          <dl class="mt-3 space-y-2 text-sm">
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'SHIPMENT.FROM' | translate }}</dt><dd>{{ s.from?.postalCode }} {{ s.from?.city }} {{ s.from?.countryCode }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'SHIPMENT.TO' | translate }}</dt><dd>{{ s.to?.postalCode }} {{ s.to?.city }} {{ s.to?.countryCode }}</dd></div>
            @if (s.parcel; as p) {
              <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'SHIPMENT.SIZE' | translate }}</dt><dd class="tabular-nums">{{ p.weightGrams }} g · {{ p.lengthCm }}×{{ p.widthCm }}×{{ p.heightCm }} cm</dd></div>
            }
            @if (s.pickupDate) { <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'SHIPMENT.PICKUP' | translate }}</dt><dd>{{ s.pickupDate | day }}{{ s.pickupReference ? ' · ' + s.pickupReference : '' }}</dd></div> }
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'SHIPMENT.CREATED' | translate }}</dt><dd>{{ s.createdAt | when }}</dd></div>
            @if (s.lastPolledAt) { <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'SHIPMENT.POLLED' | translate }}</dt><dd>{{ s.lastPolledAt | when }}</dd></div> }
            @if (s.deliveredAt) { <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'SHIPMENT.DELIVERED' | translate }}</dt><dd>{{ s.deliveredAt | when }}</dd></div> }
          </dl>
        </section>
      </div>
    } @else if (missing()) {
      <app-state kind="empty" message="SHIPMENT.NOT_FOUND" />
    } @else if (res.error()) {
      <app-state kind="error" (retry)="res.reload()" />
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class ShipmentPage {
  protected readonly access = inject(Access);
  private readonly operations = inject(OperationsService);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();

  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.operations.shipment(params) });
  protected readonly s = linkedSignal<Shipment | null>(() => valueOf(this.res) ?? null);
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
  protected readonly events = computed(() => [...(this.s()?.events ?? [])].reverse());
  protected readonly statusClasses = shipmentStatusClasses;
  protected readonly busy = signal(false);

  protected refresh(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.operations.refreshShipment(this.id()).subscribe({
      next: (s) => {
        this.busy.set(false);
        this.s.set(s);
        this.toasts.success('SHIPMENT.REFRESHED');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.toasts.error(errorKey(e));
        this.res.reload();
      },
    });
  }
}
