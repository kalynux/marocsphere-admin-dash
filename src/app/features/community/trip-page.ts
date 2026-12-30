import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { TripGroup, TripMember } from '@core/models/trip-group';
import { TripGroupsService } from '@core/services/trip-groups.service';
import { environment } from '@env/environment';
import { Icon } from '@shared/ui/icon';
import { DayPipe, SayPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';
import { TripState } from './trip-state';

const INVITE_ERRORS = { NOT_FOUND: 'TRIP.NO_CLIENT', TRIP_CLOSED: 'TRIP.CLOSED', TRIP_FULL: 'TRIP.FULL', TRIP_REQUEST_REFUSED: 'TRIP.REFUSED' };

/** One travellers' group: who is in it, who waits, and what support can do. Never what they say to each other. */
@Component({
  selector: 'app-trip-page',
  imports: [FormsModule, RouterLink, TranslatePipe, DayPipe, Icon, ReasonDialog, SayPipe, StateView, TripState, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/trips" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'TRIPS.TITLE' | translate }}</a>
    @if (trip(); as t) {
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h1 class="page-title break-words" dir="auto">{{ t.title }}</h1>
          <div class="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><app-trip-state [trip]="t" /> {{ t.city }} · {{ t.startDate | day }} – {{ t.endDate | day }}</div>
        </div>
        @if (access.can('COMMUNITY_MODERATE')) {
          <div class="flex flex-wrap gap-2">
            @if (t.hiddenAt) {
              <button type="button" class="btn-ghost" (click)="ask('hide')">{{ 'LISTING.CHANGE_REASON' | translate }}</button>
              <button type="button" class="btn-secondary" [disabled]="busy()" (click)="unhide()">{{ 'LISTING.UNHIDE' | translate }}</button>
            } @else {
              <button type="button" class="btn-danger" (click)="ask('hide')">{{ 'LISTING.HIDE' | translate }}</button>
            }
          </div>
        }
      </div>
      @if (t.hiddenAt) {
        <div class="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-900"><p class="font-semibold">{{ 'TRIP.HIDDEN_SINCE' | translate: { at: (t.hiddenAt | when) } }}</p><p class="mt-1 whitespace-pre-line break-words" dir="auto">{{ t.hiddenReason }}</p></div>
      }

      <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div class="min-w-0 space-y-6 lg:col-span-2">
          <section class="card">
            <h2 class="section-title">{{ 'TRIP.PEOPLE' | translate: { count: t.memberCount, places: t.places } }}</h2>
            <ul class="mt-2 divide-y divide-border">
              @for (m of members(); track m.id) {
                <li class="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <span class="min-w-0">
                    @if (m.person.clientId && access.can('ACCOUNTS_VIEW')) {
                      <a class="font-semibold text-primary hover:underline" [routerLink]="['/accounts', 'clients', m.person.clientId]">{{ m.person.name || m.person.email || ('COMMON.CLOSED_ACCOUNT' | translate) }}</a>
                    } @else { <span class="font-semibold">{{ m.person.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</span> }
                    <span class="block text-xs text-muted-foreground">{{ (m.organiser ? 'TRIP.ORGANISER' : 'TRIP_MEMBER.' + m.status) | translate }} · {{ m.since | when }}</span>
                  </span>
                  @if (!m.organiser && canRemove(m) && access.can('COMMUNITY_MODERATE')) { <button type="button" class="btn-ghost" (click)="ask(m)">{{ 'TRIP.REMOVE' | translate }}</button> }
                </li>
              }
            </ul>
          </section>
          @if (t.description) { <section class="card"><h2 class="section-title">{{ 'TRIP.DESCRIPTION' | translate }}</h2><p class="mt-2 whitespace-pre-line text-sm wrap-anywhere" dir="auto">{{ t.description }}</p></section> }
        </div>
        <div class="space-y-6">
          @if (access.can('COMMUNITY_MODERATE') && t.status === 'OPEN' && !t.hiddenAt) {
            <section class="card">
              <h2 class="section-title">{{ 'TRIP.INVITE' | translate }}</h2>
              <p class="hint">{{ 'TRIP.INVITE_HINT' | translate }}</p>
              <form class="mt-3 space-y-3" (ngSubmit)="invite()">
                <label class="label" for="email">{{ 'TRIP.EMAIL' | translate }}</label>
                <input id="email" name="email" type="email" class="input" maxlength="254" autocomplete="off" [(ngModel)]="email" />
                @if (inviteError()) { <p class="field-error" role="alert">{{ inviteError() | say }}</p> }
                <button type="submit" class="btn-primary" [disabled]="busy() || !email().trim()">{{ 'TRIP.SEND_INVITATION' | translate }}</button>
              </form>
            </section>
          }
          <section class="card">
            <h2 class="section-title">{{ 'TRIP.PRIVATE' | translate }}</h2>
            <p class="mt-2 text-sm text-muted-foreground">{{ 'TRIP.PRIVATE_TEXT' | translate }}</p>
            @if (t.onSite) { <a class="mt-3 inline-block text-sm font-semibold text-primary hover:underline" [href]="siteUrl + '/community/travel/' + t.id" target="_blank" rel="noopener">{{ 'POST.SEE_ON_SITE' | translate }} <app-icon name="external" [size]="14" /></a> }
          </section>
        </div>
      </div>

      @if (asking(); as a) {
        @if (a === 'hide') {
          <app-reason-dialog title="TRIP.HIDE_TITLE" text="TRIP.HIDE_TEXT" [action]="t.hiddenAt ? 'LISTING.CHANGE_REASON' : 'LISTING.HIDE'" hint="TRIP.MEMBERS_READ" [needsReason]="true" [danger]="!t.hiddenAt" [error]="refused()" [busy]="busy()" (confirm)="hide($event)" (cancel)="asking.set(null)" />
        } @else {
          <app-reason-dialog title="TRIP.REMOVE_TITLE" text="TRIP.REMOVE_TEXT" [params]="{ name: a.person.name || a.person.email || '' }" action="TRIP.REMOVE" [danger]="true" [error]="refused()" [busy]="busy()" (confirm)="remove(a)" (cancel)="asking.set(null)" />
        }
      }
    } @else if (missing()) {
      <div class="mt-4"><app-state kind="empty" message="TRIP.NOT_FOUND" /></div>
    } @else if (res.error()) {
      <div class="mt-4"><app-state kind="error" [message]="error()" (retry)="res.reload()" /></div>
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class TripPage {
  protected readonly access = inject(Access);
  private readonly trips = inject(TripGroupsService);
  private readonly toasts = inject(Toasts);
  readonly id = input.required<string>();

  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.trips.one(params) });
  private readonly people = rxResource({ params: () => this.id(), stream: ({ params }) => this.trips.members(params) });
  protected readonly trip = linkedSignal<TripGroup | null>(() => valueOf(this.res) ?? null);
  protected readonly members = linkedSignal<TripMember[]>(() => valueOf(this.people) ?? []);
  protected readonly missing = computed(() => !!this.res.error() && ApiError.from(this.res.error()).status === 404);
  protected readonly error = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));
  protected readonly asking = signal<'hide' | TripMember | null>(null);
  protected readonly busy = signal(false);
  protected readonly refused = signal<Message>('');
  protected readonly email = signal('');
  protected readonly inviteError = signal<Message>('');
  protected readonly siteUrl = environment.siteUrl;

  protected canRemove(m: TripMember): boolean {
    return m.status === 'MEMBER' || m.status === 'REQUESTED' || m.status === 'INVITED';
  }

  protected ask(what: 'hide' | TripMember): void {
    this.refused.set('');
    this.asking.set(what);
  }

  protected hide(reason: string): void {
    this.act(this.trips.hide(this.id(), reason), (t) => this.shown(t, 'TRIP.HIDDEN_OK'));
  }

  protected unhide(): void {
    this.act(this.trips.unhide(this.id()), (t) => this.shown(t, 'TRIP.SHOWN_OK'));
  }

  protected remove(m: TripMember): void {
    this.act(this.trips.remove(this.id(), m.id), (list) => this.changed(list, 'TRIP.REMOVED_OK'));
  }

  protected invite(): void {
    const email = this.email().trim();
    if (!email || this.busy()) return;
    this.busy.set(true);
    this.inviteError.set('');
    this.trips.invite(this.id(), email).subscribe({
      next: (list) => {
        this.busy.set(false);
        this.email.set('');
        this.changed(list, 'TRIP.INVITED_OK');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.inviteError.set(fieldErrors(e)['email'] ?? errorKey(e, INVITE_ERRORS));
      },
    });
  }

  private act<T>(call: Observable<T>, then: (value: T) => void): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.refused.set('');
    call.subscribe({
      next: (value) => {
        this.busy.set(false);
        this.asking.set(null);
        then(value);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        if (this.asking()) this.refused.set(fieldErrors(e)['reason'] ?? errorKey(e));
        else this.toasts.error(errorKey(e));
      },
    });
  }

  private shown(t: TripGroup, message: string): void {
    this.trip.set(t);
    this.toasts.success(message);
  }

  /** Someone came or went: the group's own numbers changed too. */
  private changed(list: TripMember[], message: string): void {
    this.members.set(list);
    this.res.reload();
    this.toasts.success(message);
  }
}
