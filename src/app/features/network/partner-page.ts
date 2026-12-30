import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable, of } from 'rxjs';
import { Access } from '@core/auth/access';
import { PARTNER_KINDS, Partner, PartnerKind } from '@core/models/network';
import { NetworkService } from '@core/services/network.service';
import { environment } from '@env/environment';
import { CopyButton } from '@shared/ui/copy-button';
import { Icon } from '@shared/ui/icon';
import { SayPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';
import { CooperativeSelect } from './cooperative-select';

/** One partner (`/partners/new` writes one): who they are, their papers, and their private link, shown once. */
@Component({
  selector: 'app-partner-page',
  imports: [FormsModule, RouterLink, TranslatePipe, CooperativeSelect, CopyButton, Icon, ReasonDialog, SayPipe, StateView, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/partners" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'NETWORK.TITLE' | translate }}</a>
    @if (isNew() || shown()) {
      @let p = shown();
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div><h1 class="page-title break-words" dir="auto">{{ p ? p.name : ('NETWORK.NEW' | translate) }}</h1>
          @if (p) { <p class="mt-1 text-sm text-muted-foreground">{{ 'PARTNER_KIND.' + p.kind | translate }} · <span class="font-mono">{{ p.code }}</span></p> }</div>
        @if (p && canEdit()) {
          @if (p.suspendedAt) { <button type="button" class="btn-secondary" [disabled]="busy()" (click)="act(network.resume(p.id), 'NETWORK.RESUMED')">{{ 'NETWORK.RESUME' | translate }}</button> }
          @else { <button type="button" class="btn-danger" (click)="refused.set(''); asking.set('suspend')">{{ 'NETWORK.SUSPEND' | translate }}</button> }
        }
      </div>
      @if (p?.suspendedAt) { <p class="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-900">{{ 'NETWORK.SUSPENDED' | translate }} · {{ p?.suspendedAt | when }}<span class="block" dir="auto">{{ p?.suspendedReason }}</span></p> }
      <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form class="card space-y-4 lg:col-span-2" (ngSubmit)="save()">
          <fieldset [disabled]="!canEdit()" class="space-y-4">
            @if (!p) {
              <div><label class="label" for="kind">{{ 'NETWORK.KIND' | translate }}</label>
                <select id="kind" name="kind" class="input" [ngModel]="kind()" (ngModelChange)="kind.set($event)">@for (k of kinds; track k) { <option [value]="k">{{ 'PARTNER_KIND.' + k | translate }}</option> }</select>
                <p class="hint">{{ 'PARTNER_HELP.' + kind() | translate }}</p></div>
            } @else { <p class="hint">{{ 'PARTNER_HELP.' + kind() | translate }}</p> }
            <div><label class="label" for="name">{{ 'NETWORK.NAME' | translate }}</label><input id="name" name="name" class="input" maxlength="80" required [(ngModel)]="draft.name" /><p class="hint">{{ 'NETWORK.NAME_HINT' | translate }}</p>@if (err('name'); as e) { <p class="field-error">{{ e | say }}</p> }</div>
            <div><label class="label" for="city">{{ 'NETWORK.CITY' | translate }}</label><input id="city" name="city" class="input" maxlength="80" required [(ngModel)]="draft.city" />@if (err('city'); as e) { <p class="field-error">{{ e | say }}</p> }</div>
            <div><label class="label" for="contact">{{ 'NETWORK.CONTACT' | translate }}</label><input id="contact" name="contact" class="input" maxlength="120" [(ngModel)]="draft.contact" /><p class="hint">{{ 'NETWORK.STAFF_ONLY' | translate }}</p></div>
            @if (kind() === 'AGENCY') {
              <div><label class="label" for="licence">{{ 'NETWORK.LICENCE' | translate }}</label><input id="licence" name="licence" class="input" maxlength="60" [(ngModel)]="draft.licenceNumber" />@if (err('licenceNumber'); as e) { <p class="field-error">{{ e | say }}</p> }</div>
              <div><label class="label" for="seen">{{ 'NETWORK.LICENCE_SEEN' | translate }}</label><input id="seen" name="seen" type="date" class="input" [(ngModel)]="draft.licenceVerifiedOn" /><p class="hint">{{ 'NETWORK.LICENCE_HINT' | translate }}</p>@if (err('licenceVerifiedOn'); as e) { <p class="field-error">{{ e | say }}</p> }</div>
            }
            @if (kind() === 'COOPERATIVE' && !p) { <div><app-cooperative-select [(value)]="cooperativeId" />@if (err('cooperativeId'); as e) { <p class="field-error">{{ e | say }}</p> }</div> }
            @if (p?.cooperativeId; as cooperative) { <a class="text-sm font-semibold text-primary hover:underline" [routerLink]="['/cooperatives', cooperative]">{{ 'NETWORK.SEE_COOPERATIVE' | translate }}</a> }
            @if (kind() === 'ANIMATOR') {
              <div><label class="label" for="trained">{{ 'NETWORK.TRAINED' | translate }}</label><input id="trained" name="trained" type="date" class="input" [(ngModel)]="draft.trainedOn" /><p class="hint">{{ 'NETWORK.TRAINED_HINT' | translate }}</p>@if (err('trainedOn'); as e) { <p class="field-error">{{ e | say }}</p> }</div>
            }
            @if (canEdit()) { <button type="submit" class="btn-primary" [disabled]="busy() || !draft.name.trim() || !draft.city.trim() || (!p && kind() === 'COOPERATIVE' && !cooperativeId())">{{ 'COMMON.SAVE' | translate }}</button> }
          </fieldset>
        </form>
        @if (p) {
          <section class="card space-y-3 self-start text-sm">
            <h2 class="section-title">{{ 'NETWORK.LINK' | translate }}</h2>
            @if (link(); as l) {
              <p class="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">{{ 'NETWORK.LINK_ONCE' | translate }}</p>
              <p class="break-all font-mono text-xs">{{ l }} <app-copy [value]="l" label="NETWORK.LINK" /></p>
            } @else if (p.linkMadeAt) { <p>{{ 'NETWORK.LINK_MADE' | translate }} {{ p.linkMadeAt | when }}</p> }
            @else { <p>{{ 'NETWORK.NO_LINK' | translate }}</p> }
            <p class="text-muted-foreground">{{ 'NETWORK.LINK_HELP' | translate }}</p>
            @if (canEdit()) { <button type="button" class="btn-secondary" [disabled]="busy()" (click)="p.hasLink ? asking.set('key') : makeLink()">{{ (p.hasLink ? 'NETWORK.MAKE_LINK' : 'NETWORK.FIRST_LINK') | translate }}</button> }
          </section>
        }
      </div>
      @if (asking() === 'suspend') { <app-reason-dialog title="NETWORK.SUSPEND" text="NETWORK.SUSPEND_TEXT" action="NETWORK.SUSPEND" hint="NETWORK.STAFF_ONLY" [needsReason]="true" [danger]="true" [error]="refused()" [busy]="busy()" (confirm)="act(network.suspend(p!.id, $event), 'NETWORK.SUSPENDED')" (cancel)="asking.set(null)" /> }
      @if (asking() === 'key') { <app-reason-dialog title="NETWORK.MAKE_LINK" text="NETWORK.NEW_LINK_TEXT" action="NETWORK.MAKE_LINK" [error]="refused()" [busy]="busy()" (confirm)="makeLink()" (cancel)="asking.set(null)" /> }
    } @else if (res.error()) { <div class="mt-4"><app-state kind="error" [message]="error()" (retry)="res.reload()" /></div> }
    @else { <app-state kind="loading" /> }
  `,
})
export class PartnerPage {
  protected readonly network = inject(NetworkService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);
  private readonly access = inject(Access);

  /** The router gives `undefined` on `/new`, never the default value. */
  readonly id = input<string, string | undefined>('new', { transform: (id) => id ?? 'new' });
  protected readonly kinds = PARTNER_KINDS;
  protected readonly isNew = computed(() => this.id() === 'new');
  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => (params === 'new' ? of(null) : this.network.partner(params)) });
  protected readonly shown = linkedSignal<Partner | null>(() => valueOf(this.res) ?? null);
  protected readonly kind = linkedSignal<PartnerKind>(() => this.shown()?.kind ?? 'HOST');
  protected readonly error = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));
  protected readonly canEdit = computed(() => this.access.can('COOPERATIVES_EDIT'));
  protected readonly asking = signal<'suspend' | 'key' | null>(null);
  protected readonly link = signal('');
  protected readonly cooperativeId = signal('');
  protected readonly busy = signal(false);
  protected readonly refused = signal<Message>('');
  protected readonly errors = signal<Record<string, Message>>({});
  protected draft = draftOf(null);

  constructor() {
    effect(() => {
      this.draft = draftOf(this.shown());
    });
  }

  protected err(field: string): Message {
    return this.errors()[field] ?? this.errors()[`partner.${field}`] ?? '';
  }

  protected save(): void {
    if (this.busy()) return;
    const text = (s: string): string | null => s.trim() || null;
    const d = this.draft;
    const body = {
      name: d.name.trim(), city: d.city.trim(), contact: text(d.contact),
      licenceNumber: text(d.licenceNumber), licenceVerifiedOn: text(d.licenceVerifiedOn), trainedOn: text(d.trainedOn),
    };
    const p = this.shown();
    this.errors.set({});
    this.busy.set(true);
    (p ? this.network.update(p.id, body) : this.network.create(this.kind(), body, this.cooperativeId() || null)).subscribe({
      next: (saved) => {
        this.busy.set(false);
        this.toasts.success('COMMON.SAVED');
        if (p) this.shown.set(saved);
        else void this.router.navigate(['/partners', saved.id], { replaceUrl: true });
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.errors.set(fieldErrors(e));
        this.toasts.error(errorKey(e));
      },
    });
  }

  protected makeLink(): void {
    this.busy.set(true);
    this.network.newKey(this.id()).subscribe({
      next: ({ key }) => {
        this.busy.set(false);
        this.asking.set(null);
        this.link.set(`${environment.siteUrl}/partner-space#key=${key}`);
        this.shown.update((p) => p && { ...p, hasLink: true });
      },
      error: (e: unknown) => this.failed(e),
    });
  }

  protected act(call: Observable<Partner>, message: string): void {
    this.busy.set(true);
    call.subscribe({
      next: (p) => {
        this.busy.set(false);
        this.asking.set(null);
        this.shown.set(p);
        this.toasts.success(message);
      },
      error: (e: unknown) => this.failed(e),
    });
  }

  private failed(e: unknown): void {
    this.busy.set(false);
    if (this.asking()) this.refused.set(errorKey(e));
    else this.toasts.error(errorKey(e));
  }
}

function draftOf(p: Partner | null) {
  return {
    name: p?.name ?? '', city: p?.city ?? '', contact: p?.contact ?? '',
    licenceNumber: p?.licenceNumber ?? '', licenceVerifiedOn: p?.licenceVerifiedOn ?? '', trainedOn: p?.trainedOn ?? '',
  };
}
