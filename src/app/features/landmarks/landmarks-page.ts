import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { ImportResult, LANDMARK_CATEGORIES, Landmark } from '@core/models/admin';
import { ContentService } from '@core/services/content.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { MadPipe, SayPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { TableRoles } from '@shared/ui/table-roles';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { valueOf } from '@shared/utils/resource';
import { ImportProblem, importProblems } from './import-message';

const MAX_FILE = 10 * 1024 * 1024;

/** Heritage sites shown on the map and used by itineraries; created one by one or from a CSV file. */
@Component({
  selector: 'app-landmarks-page',
  imports: [FormsModule, RouterLink, TranslatePipe, Icon, Pager, MadPipe, SayPipe, StateView, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="page-title">{{ 'LANDMARKS.TITLE' | translate }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ 'LANDMARKS.SUBTITLE' | translate }}</p>
      </div>
      <div class="flex flex-wrap gap-2">
        @if (access.can('LANDMARKS_IMPORT')) {
          <label class="btn-secondary cursor-pointer" [class.opacity-50]="importing()">
            <app-icon name="upload" [size]="18" /> {{ (importing() ? 'LANDMARKS.IMPORTING' : 'LANDMARKS.IMPORT') | translate }}
            <input type="file" accept=".csv,text/csv" class="sr-only" [disabled]="importing()" (change)="importFile($event)" />
          </label>
        }
        @if (access.can('LANDMARKS_EDIT')) {
          <a class="btn-primary" routerLink="/landmarks/new"><app-icon name="plus" [size]="18" /> {{ 'LANDMARKS.NEW' | translate }}</a>
        }
      </div>
    </div>

    @if (imported(); as r) {
      <p class="mt-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900" role="status">
        {{ 'LANDMARKS.IMPORT_DONE' | translate: r }}
        <button type="button" class="ms-2 underline" (click)="imported.set(null)">{{ 'COMMON.CLOSE' | translate }}</button>
      </p>
    }
    @if (importErrors().length) {
      <section class="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-900" role="alert">
        <p class="font-semibold">{{ 'LANDMARKS.IMPORT_FAILED' | translate: { count: importErrorCount() } }}</p>
        <ul class="mt-2 max-h-60 space-y-1 overflow-y-auto font-mono text-xs">
          @for (e of importErrors(); track e.line) {
            <li>
              {{ 'LANDMARKS.LINE' | translate: { line: e.line } }} —
              @for (p of e.problems; track $index) { {{ p.column ? p.column + ': ' : '' }}{{ p.message | say }} }
            </li>
          }
        </ul>
        <button type="button" class="mt-2 underline" (click)="importErrors.set([])">{{ 'COMMON.CLOSE' | translate }}</button>
      </section>
    }
    <details class="mt-3 text-sm text-muted-foreground">
      <summary class="cursor-pointer">{{ 'LANDMARKS.CSV_HELP' | translate }}</summary>
      <p class="mt-2">{{ 'LANDMARKS.CSV_TEXT' | translate }}</p>
      <pre class="mt-2 overflow-x-auto rounded bg-muted p-2 text-xs">name,category,zone,latitude,longitude,entry_price_mad,description,unesco,historical_period,architectural_notes,intangible_heritage</pre>
    </details>

    <div class="mt-5 flex flex-wrap items-center gap-2">
      <select class="input w-auto" [ngModel]="category() ?? ''" (ngModelChange)="set({ category: $event })" [attr.aria-label]="'LANDMARK.CATEGORY' | translate">
        <option value="">{{ 'LANDMARKS.ALL_CATEGORIES' | translate }}</option>
        @for (c of categories; track c) { <option [value]="c">{{ 'LANDMARK_CATEGORY.' + c | translate }}</option> }
      </select>
      <select class="input w-auto" [ngModel]="zone() ?? ''" (ngModelChange)="set({ zone: $event })" [attr.aria-label]="'LANDMARK.ZONE' | translate">
        <option value="">{{ 'LANDMARKS.ALL_ZONES' | translate }}</option>
        @for (z of zones(); track z.zone) { <option [value]="z.zone">{{ z.zone }} ({{ z.count }})</option> }
      </select>
      <select class="input w-auto" [ngModel]="unesco() ?? ''" (ngModelChange)="set({ unesco: $event })" aria-label="UNESCO">
        <option value="">{{ 'LANDMARKS.UNESCO_ALL' | translate }}</option>
        <option value="true">{{ 'LANDMARKS.UNESCO_YES' | translate }}</option>
        <option value="false">{{ 'LANDMARKS.UNESCO_NO' | translate }}</option>
      </select>
      <select class="input w-auto" [ngModel]="sort() ?? ''" (ngModelChange)="set({ sort: $event })" [attr.aria-label]="'BOOKINGS.SORT' | translate">
        <option value="">{{ (q() ? 'LANDMARKS.SORT_BEST' : 'LANDMARKS.SORT_NAME') | translate }}</option>
        @if (q()) { <option value="name">{{ 'LANDMARKS.SORT_NAME' | translate }}</option> }
        <option value="newest">{{ 'BOOKINGS.SORT_newest' | translate }}</option>
      </select>
      <form class="ms-auto flex gap-2" (ngSubmit)="set({ q: text.trim() })" role="search">
        <input name="q" class="input w-56" [placeholder]="'LANDMARKS.SEARCH' | translate" [(ngModel)]="text" [attr.aria-label]="'COMMON.SEARCH' | translate" />
        <button type="submit" class="btn-secondary" [attr.aria-label]="'COMMON.SEARCH' | translate"><app-icon name="search" [size]="18" /></button>
      </form>
    </div>

    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="LANDMARKS.EMPTY" />
      } @else {
        <div class="table-card">
          <table class="table @max-2xl:table-stack">
            <thead>
              <tr>
                <th>{{ 'LANDMARK.NAME' | translate }}</th>
                <th>{{ 'LANDMARK.CATEGORY' | translate }}</th>
                <th>{{ 'LANDMARK.ZONE' | translate }}</th>
                <th class="text-end">{{ 'LANDMARK.FEE' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (l of list.items(); track l.id) {
                <tr class="cursor-pointer hover:bg-muted/50" tabindex="-1" [routerLink]="['/landmarks', l.id]">
                  <td class="cell-title">
                    <a [routerLink]="['/landmarks', l.id]" class="font-semibold hover:text-primary">{{ l.name }}</a>
                    @if (l.unesco) { <span class="chip ms-2">UNESCO</span> }
                  </td>
                  <td [attr.data-label]="'LANDMARK.CATEGORY' | translate" class="text-sm">{{ 'LANDMARK_CATEGORY.' + l.category | translate }}</td>
                  <td [attr.data-label]="'LANDMARK.ZONE' | translate" class="text-sm">{{ l.zone }}</td>
                  <td [attr.data-label]="'LANDMARK.FEE' | translate" class="whitespace-nowrap text-end text-sm tabular-nums">{{ l.entryFee ? (l.entryFee | mad) : ('LANDMARK.FREE' | translate) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>
  `,
})
export class LandmarksPage {
  protected readonly access = inject(Access);
  private readonly content = inject(ContentService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  readonly q = input<string>();
  readonly category = input<string>();
  readonly zone = input<string>();
  readonly unesco = input<string>();
  readonly sort = input<string>();

  protected readonly categories = LANDMARK_CATEGORIES;
  private readonly zoneList = rxResource({ stream: () => this.content.zones() });
  protected readonly zones = computed(() => valueOf(this.zoneList) ?? []);
  protected text = '';
  protected readonly importing = signal(false);
  protected readonly imported = signal<ImportResult | null>(null);
  protected readonly importErrors = signal<{ line: string; problems: ImportProblem[] }[]>([]);
  protected readonly importErrorCount = signal(0);
  protected readonly list = new PagedList<Landmark>(
    (query) => this.content.landmarks(query),
    () => ({ q: this.q(), category: this.category(), zone: this.zone(), unesco: this.unesco(), sort: this.sort() }),
  );

  constructor() {
    effect(() => {
      this.q();
      this.category();
      this.zone();
      this.unesco();
      this.sort();
      untracked(() => {
        this.text = this.q() ?? '';
        this.list.load();
      });
    });
  }

  protected set(change: Record<string, string>): void {
    setQuery(this.router, change);
  }

  protected importFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.importing()) return;
    if (file.size > MAX_FILE) {
      this.toasts.error('LANDMARKS.FILE_TOO_LARGE');
      return;
    }
    this.importing.set(true);
    this.imported.set(null);
    this.importErrors.set([]);
    this.content.importLandmarks(file).subscribe({
      next: (r) => {
        this.importing.set(false);
        this.imported.set(r);
        this.list.load();
        this.zoneList.reload();
      },
      error: (e: unknown) => {
        this.importing.set(false);
        const error = ApiError.from(e);
        const lines = error.details?.['lines'];
        if (error.code === 'LANDMARK_IMPORT_INVALID' && lines && typeof lines === 'object') {
          this.importErrors.set(Object.entries(lines as Record<string, string>).map(([line, sentence]) => ({ line, problems: importProblems(sentence) })));
          this.importErrorCount.set(Number(error.details?.['errorCount'] ?? this.importErrors().length));
          return;
        }
        this.toasts.error(errorKey(e, { UPLOAD_TOO_LARGE: 'LANDMARKS.FILE_TOO_LARGE' }));
      },
    });
  }
}
