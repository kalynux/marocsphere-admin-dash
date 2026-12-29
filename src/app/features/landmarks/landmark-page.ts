import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { of } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { LANDMARK_CATEGORIES, Landmark, LandmarkRequest } from '@core/models/admin';
import { ContentService } from '@core/services/content.service';
import { Icon } from '@shared/ui/icon';
import { SayPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { fromCentimes, numberOrNull, textOrNull, toCentimes } from '@shared/utils/format';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';

/** 100,000 MAD, the most the API takes. */
const MAX_FEE = 10_000_000;

interface Draft {
  name: string;
  category: string;
  zone: string;
  latitude: string;
  longitude: string;
  entryFee: string;
  unesco: boolean;
  description: string;
  historicalPeriod: string;
  architecturalNotes: string;
  intangibleHeritage: string;
}

function draftOf(l: Landmark | null): Draft {
  return {
    name: l?.name ?? '',
    category: l?.category ?? 'MONUMENT',
    zone: l?.zone ?? '',
    latitude: l ? String(l.latitude) : '',
    longitude: l ? String(l.longitude) : '',
    entryFee: l ? fromCentimes(l.entryFee) : '0',
    unesco: l?.unesco ?? false,
    description: l?.description ?? '',
    historicalPeriod: l?.historicalPeriod ?? '',
    architecturalNotes: l?.architecturalNotes ?? '',
    intangibleHeritage: l?.intangibleHeritage ?? '',
  };
}

/** One landmark to create, change or delete. A `PUT` replaces every field. */
@Component({
  selector: 'app-landmark-page',
  imports: [FormsModule, RouterLink, TranslatePipe, Icon, ReasonDialog, StateView, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/landmarks" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'LANDMARKS.TITLE' | translate }}</a>
    @if (creating() || landmark()) {
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <h1 class="page-title">{{ creating() ? ('LANDMARKS.NEW' | translate) : landmark()!.name }}</h1>
        @if (!creating() && canEdit) {
          <button type="button" class="btn-danger" (click)="deleting.set(true)"><app-icon name="trash" [size]="18" /> {{ 'COMMON.DELETE' | translate }}</button>
        }
      </div>
      <form class="mt-6 space-y-6" (ngSubmit)="save()">
        <fieldset class="card grid gap-4 sm:grid-cols-2" [disabled]="!canEdit">
          <div class="sm:col-span-2">
            <label class="label" for="name">{{ 'LANDMARK.NAME' | translate }}</label>
            <input id="name" name="name" class="input" maxlength="150" required [(ngModel)]="d.name" />
            @if (err('name')) { <p class="field-error">{{ err('name') | say }}</p> }
            @if (exists()) { <p class="field-error">{{ 'LANDMARK.ERROR_EXISTS' | translate }}</p> }
          </div>
          <div>
            <label class="label" for="category">{{ 'LANDMARK.CATEGORY' | translate }}</label>
            <select id="category" name="category" class="input" [(ngModel)]="d.category">
              @for (c of categories; track c) { <option [value]="c">{{ 'LANDMARK_CATEGORY.' + c | translate }}</option> }
            </select>
          </div>
          <div>
            <label class="label" for="zone">{{ 'LANDMARK.ZONE' | translate }}</label>
            <input id="zone" name="zone" class="input" maxlength="80" required list="zones" autocomplete="off" [(ngModel)]="d.zone" />
            <datalist id="zones">@for (z of zones(); track z.zone) { <option [value]="z.zone"></option> }</datalist>
            <p class="hint">{{ 'LANDMARK.ZONE_HINT' | translate }}</p>
            @if (err('zone')) { <p class="field-error">{{ err('zone') | say }}</p> }
          </div>
          <div>
            <label class="label" for="lat">{{ 'LANDMARK.LATITUDE' | translate }}</label>
            <input id="lat" name="lat" class="input" inputmode="decimal" required [(ngModel)]="d.latitude" />
            @if (err('latitude')) { <p class="field-error">{{ err('latitude') | say }}</p> }
          </div>
          <div>
            <label class="label" for="lng">{{ 'LANDMARK.LONGITUDE' | translate }}</label>
            <input id="lng" name="lng" class="input" inputmode="decimal" required [(ngModel)]="d.longitude" />
            @if (err('longitude')) { <p class="field-error">{{ err('longitude') | say }}</p> }
          </div>
          @if (mapUrl(); as url) {
            <a class="text-sm font-semibold text-primary hover:underline sm:col-span-2" [href]="url" target="_blank" rel="noopener noreferrer">{{ 'LANDMARK.SEE_ON_MAP' | translate }}</a>
          }
          <div>
            <label class="label" for="fee">{{ 'LANDMARK.FEE_MAD' | translate }}</label>
            <input id="fee" name="fee" class="input" inputmode="decimal" [(ngModel)]="d.entryFee" />
            <p class="hint">{{ 'LANDMARK.FEE_HINT' | translate }}</p>
            @if (feeWrong()) { <p class="field-error">{{ 'LANDMARK.ERROR_FEE' | translate }}</p> }
            @if (err('entryFee')) { <p class="field-error">{{ err('entryFee') | say }}</p> }
          </div>
          <label class="flex items-center gap-2 self-end text-sm"><input type="checkbox" name="unesco" [(ngModel)]="d.unesco" /> {{ 'LANDMARK.UNESCO' | translate }}</label>
          <div class="sm:col-span-2">
            <label class="label" for="desc">{{ 'LANDMARK.DESCRIPTION' | translate }}</label>
            <textarea id="desc" name="desc" class="input min-h-28" maxlength="4000" [(ngModel)]="d.description"></textarea>
          </div>
          <div>
            <label class="label" for="period">{{ 'LANDMARK.PERIOD' | translate }}</label>
            <input id="period" name="period" class="input" maxlength="120" [(ngModel)]="d.historicalPeriod" />
          </div>
          <div class="sm:col-span-2">
            <label class="label" for="arch">{{ 'LANDMARK.ARCHITECTURE' | translate }}</label>
            <textarea id="arch" name="arch" class="input min-h-20" maxlength="2000" [(ngModel)]="d.architecturalNotes"></textarea>
          </div>
          <div class="sm:col-span-2">
            <label class="label" for="heritage">{{ 'LANDMARK.HERITAGE' | translate }}</label>
            <textarea id="heritage" name="heritage" class="input min-h-20" maxlength="2000" [(ngModel)]="d.intangibleHeritage"></textarea>
          </div>
        </fieldset>
        @if (canEdit) {
          <div class="flex justify-end gap-2">
            <a class="btn-ghost" routerLink="/landmarks">{{ 'COMMON.CANCEL' | translate }}</a>
            <button type="submit" class="btn-primary" [disabled]="saving()">{{ (saving() ? 'COMMON.SAVING' : 'COMMON.SAVE') | translate }}</button>
          </div>
        }
      </form>
      @if (deleting()) {
        <app-reason-dialog title="LANDMARK.DELETE_TITLE" text="LANDMARK.DELETE_TEXT" action="COMMON.DELETE" [danger]="true" [busy]="saving()" (confirm)="remove()" (cancel)="deleting.set(false)" />
      }
    } @else if (missing()) {
      <app-state kind="empty" message="LANDMARK.NOT_FOUND" />
    } @else if (res.error()) {
      <app-state kind="error" (retry)="res.reload()" />
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class LandmarkPage {
  private readonly access = inject(Access);
  private readonly content = inject(ContentService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  readonly id = input<string>();

  protected readonly canEdit = this.access.can('LANDMARKS_EDIT');
  protected readonly creating = computed(() => !this.id());
  protected readonly res = rxResource({ params: () => this.id() ?? null, stream: ({ params }) => (params ? this.content.landmark(params) : of(null)) });
  protected readonly landmark = computed(() => valueOf(this.res) ?? null);
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
  protected readonly categories = LANDMARK_CATEGORIES;
  protected d: Draft = draftOf(null);
  protected readonly errors = signal<Record<string, Message>>({});
  protected readonly exists = signal(false);
  protected readonly feeWrong = signal(false);
  private readonly zoneList = rxResource({ stream: () => this.content.zones() });
  /** Zones already used, suggested so that one city is not written two ways. */
  protected readonly zones = computed(() => valueOf(this.zoneList) ?? []);
  /** The saved point on a map, to check it. */
  protected readonly mapUrl = computed(() => {
    const l = this.landmark();
    return l ? `https://www.openstreetmap.org/?mlat=${l.latitude}&mlon=${l.longitude}#map=17/${l.latitude}/${l.longitude}` : '';
  });
  protected readonly saving = signal(false);
  protected readonly deleting = signal(false);

  constructor() {
    effect(() => {
      const l = this.landmark();
      untracked(() => (this.d = draftOf(l)));
    });
  }

  protected err(field: string): Message {
    return this.errors()[field] ?? '';
  }

  protected save(): void {
    if (this.saving()) return;
    const d = this.d;
    this.errors.set({});
    this.exists.set(false);
    const entryFee = d.entryFee.trim() ? toCentimes(d.entryFee) : 0;
    // An amount that cannot be read must never become "free".
    this.feeWrong.set(entryFee === null || entryFee > MAX_FEE);
    if (entryFee === null || this.feeWrong()) return;
    const body: LandmarkRequest = {
      name: d.name.trim(),
      category: d.category,
      zone: d.zone.trim(),
      latitude: numberOrNull(String(d.latitude).replace(',', '.')) as number,
      longitude: numberOrNull(String(d.longitude).replace(',', '.')) as number,
      entryFee,
      unesco: d.unesco,
      description: textOrNull(d.description),
      historicalPeriod: textOrNull(d.historicalPeriod),
      architecturalNotes: textOrNull(d.architecturalNotes),
      intangibleHeritage: textOrNull(d.intangibleHeritage),
    };
    this.saving.set(true);
    const id = this.id();
    (id ? this.content.updateLandmark(id, body) : this.content.createLandmark(body)).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.toasts.success('COMMON.SAVED');
        if (!id) void this.router.navigate(['/landmarks', saved.id], { replaceUrl: true });
        else this.res.set(saved);
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.errors.set(fieldErrors(e));
        this.exists.set(ApiError.from(e).code === 'LANDMARK_EXISTS');
        this.toasts.error(errorKey(e, { LANDMARK_EXISTS: 'LANDMARK.ERROR_EXISTS' }));
      },
    });
  }

  protected remove(): void {
    const id = this.id();
    if (!id || this.saving()) return;
    this.saving.set(true);
    this.content.deleteLandmark(id).subscribe({
      next: () => {
        this.saving.set(false);
        this.toasts.success('LANDMARK.DELETED');
        void this.router.navigate(['/landmarks']);
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.deleting.set(false);
        this.toasts.error(errorKey(e));
      },
    });
  }
}
