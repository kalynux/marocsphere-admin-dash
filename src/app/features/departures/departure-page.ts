import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { StaffDeparture, StaffSeat } from '@core/models/departure';
import { DeparturesService } from '@core/services/departures.service';
import { environment } from '@env/environment';
import { Icon } from '@shared/ui/icon';
import { DayPipe, MadPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';
import { DepartureDeal } from '../network/departure-deal';
import { DEPARTURE_ERRORS, DepartureForm } from './departure-form';
import { DepartureState } from './departure-state';

type Asked = 'confirm' | 'cancel' | StaffSeat;

/** One departure: what it says, who comes, and what staff can do with it. */
@Component({
  selector: 'app-departure-page',
  imports: [RouterLink, TranslatePipe, DayPipe, DepartureDeal, DepartureForm, DepartureState, Icon, MadPipe, ReasonDialog, StateView, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/departures" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'DEPARTURES.TITLE' | translate }}</a>
    @if (shown(); as s) {
      @let d = s.departure;
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h1 class="page-title break-words" dir="auto">{{ d.title }}</h1>
          <div class="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><app-departure-state [departure]="d" /> {{ d.city }} · {{ d.startDate | day }}@if (d.endDate !== d.startDate) { – {{ d.endDate | day }} } · {{ d.startTime }}</div>
          <p class="mt-2 text-sm">@if (d.host.type === 'COOPERATIVE' && access.can('COOPERATIVES_VIEW')) { <a class="font-semibold text-primary hover:underline" [routerLink]="['/cooperatives', d.host.id]">{{ d.host.name }}</a> } @else { <span class="font-semibold">{{ d.host.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</span> }
            @if (d.artisan) { · {{ 'DEPARTURES.RECEIVED_BY' | translate: { name: d.artisan.name } }} }</p>
        </div>
        @if (running()) {
          <div class="flex flex-wrap gap-2">
            @if (d.status === 'PROPOSED' && access.can('COMMUNITY_MODERATE')) { <button type="button" class="btn-primary" [disabled]="busy()" (click)="approve()">{{ 'DEPARTURES.APPROVE' | translate }}</button> }
            @if (d.status === 'OPEN' && d.peopleCount > 0 && ours()) { <button type="button" class="btn-secondary" (click)="ask('confirm')">{{ 'DEPARTURES.CONFIRM' | translate }}</button> }
            @if (access.can('COMMUNITY_MODERATE')) { <button type="button" class="btn-secondary" [disabled]="busy()" (click)="pause(!d.paused)">{{ (d.paused ? 'DEPARTURES.RESUME' : 'DEPARTURES.PAUSE') | translate }}</button> <button type="button" class="btn-danger" (click)="ask('cancel')">{{ 'DEPARTURES.CANCEL' | translate }}</button> }
          </div>
        }
      </div>
      @if (d.status === 'PROPOSED') { <p class="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{{ 'DEPARTURES.FIRST' | translate: { date: (d.decideBy | day) } }}</p> }
      @if (d.paused) { <p class="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{{ 'DEPARTURES.PAUSED_TEXT' | translate }}</p> }
      @if (d.cancelCause) { <div class="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-900"><p class="font-semibold">{{ 'DEPARTURES.CAUSE_' + d.cancelCause | translate }}</p>@if (d.cancelReason) { <p class="mt-1 whitespace-pre-line break-words" dir="auto">{{ d.cancelReason }}</p> }</div> }

      <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div class="min-w-0 space-y-6 lg:col-span-2">
          <section class="card space-y-4 text-sm">
            <p class="whitespace-pre-line wrap-anywhere" dir="auto">{{ d.description }}</p>
            <div><h2 class="section-title">{{ 'DEPARTURES.PROGRAMME' | translate }}</h2>
              <ol class="mt-2 space-y-2">@for (p of d.programme; track $index) { <li dir="auto"><span class="font-semibold">{{ p.day }}. {{ p.title }}</span>@if (p.details) { <span class="block whitespace-pre-line text-muted-foreground wrap-anywhere">{{ p.details }}</span> }</li> }</ol></div>
            <div><h2 class="section-title">{{ 'DEPARTURES.INCLUDED' | translate }}</h2><ul class="mt-2 list-disc ps-5">@for (i of d.included; track $index) { <li dir="auto">{{ i }}</li> }</ul></div>
          </section>
          <section class="card">
            <h2 class="section-title">{{ 'DEPARTURES.WHO_COMES' | translate }}</h2>
            @if (!seats().length) { <p class="mt-2 text-sm text-muted-foreground">{{ 'DEPARTURES.NOBODY' | translate }}</p> }
            <ul class="mt-2 divide-y divide-border">
              @for (row of seats(); track row.seat.id) {
                <li class="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <span class="min-w-0"><span class="font-semibold">{{ row.seat.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</span>@if (row.email) { <span class="text-muted-foreground wrap-anywhere"> · {{ row.email }}</span> }
                    <span class="block text-xs text-muted-foreground">{{ 'DEPARTURES.SEAT_' + row.seat.status | translate }} · {{ 'DEPARTURES.PLACES' | translate: { count: row.seat.people } }} · {{ row.seat.since | when }}@if (row.seat.comingAt) { · {{ 'DEPARTURES.STILL_COMES' | translate }} }</span>
                    @if (row.seat.note) { <span class="mt-1 block whitespace-pre-line wrap-anywhere" dir="auto">{{ row.seat.note }}</span> }</span>
                  @if (running() && (row.seat.status === 'JOINED' || row.seat.status === 'WAITING') && access.can('COMMUNITY_MODERATE')) { <button type="button" class="btn-ghost" (click)="ask(row)">{{ 'DEPARTURES.REMOVE' | translate }}</button> }
                </li>
              }
            </ul>
          </section>
          @if (access.can('COOPERATIVES_VIEW')) { <app-departure-deal [id]="id()" [names]="names()" /> }
        </div>
        <section class="card space-y-3 self-start text-sm">
          <p class="text-lg font-semibold">{{ d.pricePerPerson | mad }}</p>
          <p class="text-muted-foreground">{{ 'DEPARTURES.PAID_THERE' | translate }}</p>
          <p>{{ 'DEPARTURES.PEOPLE' | translate: { count: d.peopleCount, min: d.minPeople, max: d.maxPeople } }}</p>
          <p><span class="font-semibold">{{ 'DEPARTURES.DECIDE_BY' | translate }}</span><br />{{ d.decideBy | day }}</p>
          <p dir="auto"><span class="font-semibold">{{ 'DEPARTURES.MEETING_POINT' | translate }}</span><br />{{ d.meetingPoint }}</p>
          @if (s.onSite) { <a class="inline-block font-semibold text-primary hover:underline" [href]="siteUrl + '/departures/' + d.id" target="_blank" rel="noopener">{{ 'POST.SEE_ON_SITE' | translate }} <app-icon name="external" [size]="14" /></a> }
          @else if (running() && !d.host.onSite) { <p role="status" class="rounded-lg bg-red-50 p-3 text-red-800">{{ 'DEPARTURES.HOST_NOT_ON_SITE' | translate }}</p> }
        </section>
      </div>
      @if (running() && ours()) {
        @if (editing()) { <div class="mt-6"><app-departure-form [departure]="d" (saved)="changed($event)" /></div> }
        @else { <button type="button" class="btn-secondary mt-6" (click)="editing.set(true)">{{ 'DEPARTURES.EDIT' | translate }}</button> }
      }

      @if (asking(); as a) {
        @if (a === 'cancel') {
          <app-reason-dialog title="DEPARTURES.CANCEL" text="DEPARTURES.CANCEL_TEXT" action="DEPARTURES.CANCEL" [needsReason]="true" [danger]="true" [error]="refused()" [busy]="busy()" (confirm)="cancel($event)" (cancel)="asking.set(null)" />
        } @else if (a === 'confirm') {
          <app-reason-dialog title="DEPARTURES.CONFIRM" text="DEPARTURES.CONFIRM_TEXT" [params]="{ count: d.peopleCount }" action="DEPARTURES.CONFIRM" [error]="refused()" [busy]="busy()" (confirm)="confirm()" (cancel)="asking.set(null)" />
        } @else {
          <app-reason-dialog title="DEPARTURES.REMOVE" text="DEPARTURES.REMOVE_TEXT" [params]="{ name: a.seat.name || a.email || '' }" action="DEPARTURES.REMOVE" [danger]="true" [error]="refused()" [busy]="busy()" (confirm)="remove(a)" (cancel)="asking.set(null)" />
        }
      }
    } @else if (missing()) {
      <div class="mt-4"><app-state kind="empty" message="DEPARTURES.NOT_FOUND" /></div>
    } @else if (res.error()) {
      <div class="mt-4"><app-state kind="error" [message]="error()" (retry)="res.reload()" /></div>
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class DeparturePage {
  protected readonly access = inject(Access);
  private readonly departures = inject(DeparturesService);
  private readonly toasts = inject(Toasts);
  readonly id = input.required<string>();

  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.departures.one(params) });
  private readonly people = rxResource({ params: () => this.id(), stream: ({ params }) => this.departures.seats(params) });
  protected readonly shown = linkedSignal<StaffDeparture | null>(() => valueOf(this.res) ?? null);
  protected readonly seats = linkedSignal<StaffSeat[]>(() => valueOf(this.people) ?? []);
  protected readonly names = computed(() => Object.fromEntries(this.seats().map((s) => [s.seat.id, s.seat.name])));
  protected readonly missing = computed(() => !!this.res.error() && ApiError.from(this.res.error()).status === 404);
  protected readonly error = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));
  protected readonly running = computed(() => {
    const d = this.shown()?.departure;
    return !!d && d.status !== 'CANCELLED' && !d.past;
  });
  /** Staff write a cooperative's; a guide writes their own. */
  protected readonly ours = computed(() => this.shown()?.departure.host.type === 'COOPERATIVE' && this.access.can('COOPERATIVES_EDIT'));
  protected readonly editing = signal(false);
  protected readonly asking = signal<Asked | null>(null);
  protected readonly busy = signal(false);
  protected readonly refused = signal<Message>('');
  protected readonly siteUrl = environment.siteUrl;

  protected ask(what: Asked): void {
    this.refused.set('');
    this.asking.set(what);
  }

  protected changed(s: StaffDeparture): void {
    this.shown.set(s);
    this.editing.set(false);
  }

  protected approve(): void {
    this.act(this.departures.approve(this.id()), (s) => this.shown.set(s), 'DEPARTURES.APPROVED');
  }

  protected pause(off: boolean): void {
    this.act(off ? this.departures.pause(this.id()) : this.departures.resume(this.id()), (s) => this.shown.set(s), off ? 'DEPARTURES.PAUSED_OK' : 'DEPARTURES.RESUMED_OK');
  }

  protected confirm(): void {
    this.act(this.departures.confirm(this.id()), (s) => this.shown.set(s), 'DEPARTURES.CONFIRMED_OK');
  }

  protected cancel(reason: string): void {
    this.act(this.departures.cancel(this.id(), reason), (s) => this.shown.set(s), 'DEPARTURES.CANCELLED_OK');
  }

  protected remove(row: StaffSeat): void {
    this.act(
      this.departures.remove(this.id(), row.seat.id),
      (list) => {
        this.seats.set(list);
        // Fewer people are in it.
        this.res.reload();
      },
      'DEPARTURES.REMOVED_OK',
    );
  }

  private act<T>(call: Observable<T>, then: (value: T) => void, message: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.refused.set('');
    call.subscribe({
      next: (value) => {
        this.busy.set(false);
        this.asking.set(null);
        then(value);
        this.toasts.success(message);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        if (this.asking()) this.refused.set(fieldErrors(e)['reason'] ?? errorKey(e, DEPARTURE_ERRORS));
        else this.toasts.error(errorKey(e, DEPARTURE_ERRORS));
      },
    });
  }
}
