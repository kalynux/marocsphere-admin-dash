import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { CRAFTS, CooperativeLicence, CooperativePageRequest, CooperativeSheet, LICENCE_KINDS, LicenceKind } from '@core/models/admin';
import { ContentService } from '@core/services/content.service';
import { environment } from '@env/environment';
import { CoverCard } from '@shared/ui/cover-card';
import { Icon } from '@shared/ui/icon';
import { SayPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { numberOrNull, textOrNull } from '@shared/utils/format';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';
import { groupStateClasses } from '@shared/utils/status-styles';

const LANGS = [
  { code: 'fr', dir: 'ltr' },
  { code: 'en', dir: 'ltr' },
  { code: 'ar', dir: 'rtl' },
] as const;
/** The number fields, and what the API calls each. */
const NUMBERS = { year: 'foundedYear', members: 'memberCount', latitude: 'location.latitude', longitude: 'location.longitude' } as const;
const REFUSED = { COOPERATIVE_NOT_PUBLISHABLE: 'COOPERATIVE.NOT_PUBLISHABLE', COOPERATIVE_LICENCE_LIMIT_REACHED: 'COOPERATIVE.LICENCE_LIMIT' };

const text = (value: number | null | undefined): string => (value === null || value === undefined ? '' : String(value));

function draftOf(c: CooperativeSheet | null) {
  const p = c?.page;
  return {
    story: { ...(p?.story ?? { fr: '', en: '', ar: '' }) },
    crafts: [...(p?.crafts ?? [])],
    year: text(p?.foundedYear),
    members: text(p?.memberCount),
    phone: p?.contact?.phone ?? '',
    email: p?.contact?.email ?? '',
    website: p?.contact?.website ?? '',
    latitude: text(p?.location?.latitude),
    longitude: text(p?.location?.longitude),
  };
}
const noLicence = () => ({ kind: 'REGISTRATION' as LicenceKind, name: '', number: '', issuer: '', expiresOn: '' });

/** What the site says of one cooperative: its page, its cover, its papers, and whether visitors see it. */
@Component({
  selector: 'app-cooperative-page',
  imports: [CoverCard, FormsModule, Icon, ReasonDialog, RouterLink, SayPipe, StateView, StatusBadge, TranslatePipe, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/cooperatives" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'COOPERATIVES.TITLE' | translate }}</a>
    @if (coop(); as c) {
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h1 class="page-title break-words">{{ c.name }}</h1>
          <p class="mt-1 text-sm text-muted-foreground">{{ c.city || ('COOPERATIVE.NO_CITY' | translate) }}</p>
          <div class="mt-2"><app-badge [tone]="tone(!c.publishedAt)">{{ (c.publishedAt ? 'COOPERATIVE.ON_SITE' : 'COOPERATIVE.NOT_ON_SITE') | translate }}</app-badge></div>
        </div>
        @if (canEdit) {
          @if (c.publishedAt) {
            <button type="button" class="btn-secondary" [disabled]="busy()" (click)="hiding.set(true)">{{ 'COOPERATIVE.UNPUBLISH' | translate }}</button>
          } @else {
            <button type="button" class="btn-primary" [disabled]="busy() || c.missing.length > 0" (click)="publish()">{{ 'COOPERATIVE.PUBLISH' | translate }}</button>
          }
        }
      </div>
      @if (!c.publishedAt && c.missing.length) {
        <div class="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p class="font-semibold">{{ 'COOPERATIVE.MISSING' | translate }}</p>
          <ul class="mt-1 list-disc ps-5">@for (m of c.missing; track m) { <li>{{ 'COOPERATIVE.MISSING_' + m.toUpperCase() | translate }}</li> }</ul>
        </div>
      }

      <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div class="min-w-0 space-y-6 lg:col-span-2">
          <form class="space-y-6" (ngSubmit)="save()">
            <fieldset class="space-y-6" [disabled]="!canEdit">
              <section class="card space-y-4">
                <h2 class="section-title">{{ 'COOPERATIVE.STORY' | translate }}</h2>
                <p class="hint">{{ 'COOPERATIVE.STORY_HINT' | translate }}</p>
                @for (l of langs; track l.code) {
                  <div>
                    <label class="label" [for]="'story-' + l.code">{{ 'GROUP.IN_' + l.code.toUpperCase() | translate }}</label>
                    <textarea [id]="'story-' + l.code" [name]="'story-' + l.code" class="input min-h-32" maxlength="2000" [lang]="l.code" [dir]="l.dir" [(ngModel)]="d().story[l.code]"></textarea>
                    @if (err('story.' + l.code); as e) { <p class="field-error">{{ e | say }}</p> }
                  </div>
                }
              </section>
              <section class="card space-y-4">
                <h2 class="section-title">{{ 'COOPERATIVE.ABOUT' | translate }}</h2>
                <div role="group" [attr.aria-label]="'COOPERATIVE.CRAFTS' | translate">
                  <p class="label">{{ 'COOPERATIVE.CRAFTS' | translate }}</p>
                  <div class="mt-1 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                    @for (craft of crafts; track craft) {
                      <label class="inline-flex items-center gap-2"><input type="checkbox" [id]="'craft-' + craft" [checked]="d().crafts.includes(craft)" (change)="toggle(craft)" /> {{ 'CRAFT.' + craft | translate }}</label>
                    }
                  </div>
                </div>
                <div class="grid gap-4 sm:grid-cols-2">
                  @for (f of fields; track f.id) {
                    <div>
                      <label class="label" [for]="f.id">{{ f.label | translate }}</label>
                      <input [id]="f.id" [name]="f.id" class="input" dir="ltr" [attr.maxlength]="300" [attr.inputmode]="f.mode" [(ngModel)]="d()[f.id]" />
                      @if (err(f.api); as e) { <p class="field-error">{{ e | say }}</p> }
                    </div>
                  }
                </div>
                <p class="hint">{{ 'COOPERATIVE.CONTACT_HINT' | translate }}</p>
              </section>
            </fieldset>
            @if (canEdit) {
              <div class="flex justify-end"><button type="submit" class="btn-primary" [disabled]="busy()">{{ (busy() ? 'COMMON.SAVING' : 'COMMON.SAVE') | translate }}</button></div>
            }
          </form>

          <section class="card space-y-4">
            <h2 class="section-title">{{ 'COOPERATIVE.LICENCES' | translate }}</h2>
            <p class="hint">{{ 'COOPERATIVE.LICENCES_HINT' | translate }}</p>
            @for (l of c.licences; track l.id) {
              <div class="flex flex-wrap items-start justify-between gap-3 border-t border-border pt-3">
                <div class="min-w-0 text-sm">
                  <p class="font-semibold break-words">{{ l.name }}</p>
                  <p class="text-muted-foreground break-words">{{ 'COOPERATIVE.KIND_' + l.kind | translate }}@if (l.number) { · <bdi>{{ l.number }}</bdi> }@if (l.issuer) { · {{ l.issuer }} }@if (l.expiresOn) { · {{ 'COOPERATIVE.UNTIL' | translate: { date: l.expiresOn } }} }</p>
                  <p class="mt-1 font-semibold" [class.text-green-700]="l.state === 'VERIFIED'" [class.text-amber-700]="l.state === 'EXPIRED'">{{ 'COOPERATIVE.STATE_' + l.state | translate }}@if (l.verifiedAt) { · {{ l.verifiedAt | when }} }</p>
                </div>
                @if (canEdit) {
                  <div class="flex gap-2">
                    @if (l.verifiedAt) {
                      <button type="button" class="btn-ghost" [disabled]="busy()" (click)="unverify(l)">{{ 'COOPERATIVE.UNVERIFY' | translate }}</button>
                    } @else {
                      <button type="button" class="btn-secondary" [disabled]="busy()" (click)="asked.set({ kind: 'verify', licence: l })">{{ 'COOPERATIVE.VERIFY' | translate }}</button>
                    }
                    <button type="button" class="btn-ghost text-red-700" [disabled]="busy()" (click)="asked.set({ kind: 'remove', licence: l })" [attr.aria-label]="'COMMON.DELETE' | translate"><app-icon name="trash" [size]="18" /></button>
                  </div>
                }
              </div>
            } @empty { <p class="text-sm text-muted-foreground">{{ 'COOPERATIVE.NO_LICENCE' | translate }}</p> }
            @if (canEdit) {
              <form class="grid gap-4 border-t border-border pt-4 sm:grid-cols-2" (ngSubmit)="add()">
                <div>
                  <label class="label" for="lkind">{{ 'COOPERATIVE.KIND' | translate }}</label>
                  <select id="lkind" name="lkind" class="input" [(ngModel)]="licence().kind">@for (k of kinds; track k) { <option [value]="k">{{ 'COOPERATIVE.KIND_' + k | translate }}</option> }</select>
                </div>
                <div>
                  <label class="label" for="lname">{{ 'COOPERATIVE.LICENCE_NAME' | translate }}</label>
                  <input id="lname" name="lname" class="input" maxlength="120" [(ngModel)]="licence().name" />
                  @if (licenceErrors()['name']; as e) { <p class="field-error">{{ e | say }}</p> }
                </div>
                <div>
                  <label class="label" for="lnumber">{{ 'COOPERATIVE.NUMBER' | translate }}</label>
                  <input id="lnumber" name="lnumber" class="input" maxlength="80" [(ngModel)]="licence().number" />
                </div>
                <div>
                  <label class="label" for="lissuer">{{ 'COOPERATIVE.ISSUER' | translate }}</label>
                  <input id="lissuer" name="lissuer" class="input" maxlength="120" [(ngModel)]="licence().issuer" />
                </div>
                <div>
                  <label class="label" for="lexpires">{{ 'COOPERATIVE.EXPIRES' | translate }}</label>
                  <input id="lexpires" name="lexpires" type="date" class="input" [(ngModel)]="licence().expiresOn" />
                </div>
                <div class="flex items-end"><button type="submit" class="btn-secondary" [disabled]="busy()">{{ 'COOPERATIVE.ADD_LICENCE' | translate }}</button></div>
              </form>
            }
          </section>
        </div>

        <div class="space-y-6">
          <app-cover-card [cover]="c.cover" [canEdit]="canEdit" [send]="sendCover" [erase]="eraseCover" removeText="COOPERATIVE.COVER_REMOVE_TEXT" (changed)="coop.set($event)" />
          <section class="card space-y-2 text-sm">
            <h2 class="section-title">{{ 'POST.DETAILS' | translate }}</h2>
            <p>{{ 'COOPERATIVE.ARTISANS' | translate: { count: c.artisanCount } }}</p>
            @if (c.publishedAt) {
              <a class="block font-semibold text-primary hover:underline" [href]="siteUrl + '/cooperatives/' + c.id" target="_blank" rel="noopener">{{ 'POST.SEE_ON_SITE' | translate }} <app-icon name="external" [size]="14" /></a>
            }
          </section>
        </div>
      </div>

      @if (hiding()) {
        <app-reason-dialog title="COOPERATIVE.UNPUBLISH_TITLE" text="COOPERATIVE.UNPUBLISH_TEXT" action="COOPERATIVE.UNPUBLISH" [busy]="busy()" (confirm)="unpublish()" (cancel)="hiding.set(false)" />
      }
      @if (asked(); as a) {
        @if (a.kind === 'verify') {
          <app-reason-dialog title="COOPERATIVE.VERIFY_TITLE" text="COOPERATIVE.VERIFY_TEXT" [params]="{ name: a.licence.name }" action="COOPERATIVE.VERIFY" [busy]="busy()" (confirm)="verify(a.licence)" (cancel)="asked.set(null)" />
        } @else {
          <app-reason-dialog title="COOPERATIVE.REMOVE_TITLE" text="COOPERATIVE.REMOVE_TEXT" [params]="{ name: a.licence.name }" action="COMMON.DELETE" [danger]="true" [busy]="busy()" (confirm)="remove(a.licence)" (cancel)="asked.set(null)" />
        }
      }
    } @else if (missing()) {
      <div class="mt-4"><app-state kind="empty" message="COOPERATIVE.NOT_FOUND" /></div>
    } @else if (res.error()) {
      <div class="mt-4"><app-state kind="error" [message]="error()" (retry)="res.reload()" /></div>
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class CooperativePage {
  private readonly content = inject(ContentService);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();

  protected readonly canEdit = inject(Access).can('COOPERATIVES_EDIT');
  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.content.cooperative(params) });
  protected readonly coop = linkedSignal<CooperativeSheet | null>(() => valueOf(this.res) ?? null);
  /** Follows what was read, not `coop`: a new cover or licence must not undo what is being typed. */
  protected readonly d = linkedSignal(() => draftOf(valueOf(this.res) ?? null));
  protected readonly licence = signal(noLicence());
  protected readonly errors = signal<Record<string, Message>>({});
  protected readonly licenceErrors = signal<Record<string, Message>>({});
  protected readonly busy = signal(false);
  protected readonly hiding = signal(false);
  protected readonly asked = signal<{ kind: 'verify' | 'remove'; licence: CooperativeLicence } | null>(null);
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
  protected readonly error = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));

  protected readonly langs = LANGS;
  protected readonly crafts = CRAFTS;
  protected readonly kinds = LICENCE_KINDS;
  protected readonly siteUrl = environment.siteUrl;
  protected readonly tone = groupStateClasses;
  protected readonly fields = [
    { id: 'year', api: NUMBERS.year, label: 'COOPERATIVE.YEAR', mode: 'numeric' },
    { id: 'members', api: NUMBERS.members, label: 'COOPERATIVE.MEMBERS', mode: 'numeric' },
    { id: 'phone', api: 'phone', label: 'COOPERATIVE.PHONE', mode: 'tel' },
    { id: 'email', api: 'email', label: 'COOPERATIVE.EMAIL', mode: 'email' },
    { id: 'website', api: 'website', label: 'COOPERATIVE.WEBSITE', mode: 'url' },
    { id: 'latitude', api: NUMBERS.latitude, label: 'LANDMARK.LATITUDE', mode: 'text' },
    { id: 'longitude', api: NUMBERS.longitude, label: 'LANDMARK.LONGITUDE', mode: 'text' },
  ] as const;

  protected readonly sendCover = (file: File) => this.content.setCooperativeCover(this.id(), file);
  protected readonly eraseCover = () => this.content.removeCooperativeCover(this.id());

  protected err(field: string): Message {
    return this.errors()[field] ?? '';
  }

  protected toggle(craft: string): void {
    this.d.update((d) => ({ ...d, crafts: d.crafts.includes(craft) ? d.crafts.filter((c) => c !== craft) : [...d.crafts, craft] }));
  }

  protected save(): void {
    const d = this.d();
    // An empty number is no number; anything else that is not one is a mistake to show, never a value to lose.
    const wrong = (Object.keys(NUMBERS) as (keyof typeof NUMBERS)[]).filter((k) => d[k].trim() && numberOrNull(d[k].trim()) === null);
    this.errors.set(Object.fromEntries(wrong.map((k) => [NUMBERS[k], 'COOPERATIVE.NOT_A_NUMBER'])));
    if (wrong.length) return;
    const story = { fr: d.story.fr.trim(), en: d.story.en.trim(), ar: d.story.ar.trim() };
    const placed = d.latitude.trim() || d.longitude.trim();
    const body: CooperativePageRequest = {
      story: story.fr || story.en || story.ar ? story : null,
      crafts: d.crafts,
      foundedYear: numberOrNull(d.year.trim()),
      memberCount: numberOrNull(d.members.trim()),
      phone: textOrNull(d.phone),
      email: textOrNull(d.email),
      website: textOrNull(d.website),
      location: placed ? { latitude: numberOrNull(d.latitude.trim()), longitude: numberOrNull(d.longitude.trim()) } : null,
    };
    this.run(this.content.writeCooperativePage(this.id(), body), 'COMMON.SAVED', (e) => this.errors.set(fieldErrors(e)), (c) => this.d.set(draftOf(c)));
  }

  protected publish(): void {
    this.run(this.content.publishCooperative(this.id()), 'COOPERATIVE.PUBLISHED');
  }

  protected unpublish(): void {
    this.run(this.content.unpublishCooperative(this.id()), 'COOPERATIVE.UNPUBLISHED');
  }

  protected add(): void {
    const l = this.licence();
    this.licenceErrors.set({});
    this.run(
      this.content.addLicence(this.id(), { kind: l.kind, name: l.name.trim(), number: textOrNull(l.number), issuer: textOrNull(l.issuer), expiresOn: textOrNull(l.expiresOn) }),
      'COOPERATIVE.LICENCE_ADDED',
      (e) => this.licenceErrors.set(fieldErrors(e)),
      () => this.licence.set(noLicence()),
    );
  }

  protected verify(l: CooperativeLicence): void {
    this.run(this.content.verifyLicence(this.id(), l.id), 'COOPERATIVE.LICENCE_VERIFIED');
  }

  protected unverify(l: CooperativeLicence): void {
    this.run(this.content.unverifyLicence(this.id(), l.id), 'COOPERATIVE.LICENCE_UNVERIFIED');
  }

  protected remove(l: CooperativeLicence): void {
    this.run(this.content.removeLicence(this.id(), l.id), 'COOPERATIVE.LICENCE_REMOVED');
  }

  private run(change: Observable<CooperativeSheet>, done: string, refused?: (e: unknown) => void, then?: (c: CooperativeSheet) => void): void {
    if (this.busy()) return;
    this.busy.set(true);
    const over = () => {
      this.busy.set(false);
      this.hiding.set(false);
      this.asked.set(null);
    };
    change.subscribe({
      next: (c) => {
        over();
        this.coop.set(c);
        then?.(c);
        this.toasts.success(done);
      },
      error: (e: unknown) => {
        over();
        refused?.(e);
        this.toasts.error(errorKey(e, REFUSED));
      },
    });
  }
}
