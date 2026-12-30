import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { Cooperative } from '@core/models/admin';
import { ContentService } from '@core/services/content.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { DayPipe, SayPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { TableRoles } from '@shared/ui/table-roles';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { textOrNull } from '@shared/utils/format';
import { Message } from '@shared/utils/message';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';

type Dialog = { kind: 'edit' | 'merge' | 'delete'; coop: Cooperative } | { kind: 'create'; coop: null };

/**
 * Cooperatives artisans belong to. Artisans create them by typing a name; staff tidy up: rename,
 * merge duplicates (artisans move, the duplicate goes), delete empty ones.
 */
@Component({
  selector: 'app-cooperatives-page',
  imports: [FormsModule, TranslatePipe, Icon, Pager, DayPipe, ReasonDialog, RouterLink, StateView, SayPipe, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="page-title">{{ 'COOPERATIVES.TITLE' | translate }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ 'COOPERATIVES.SUBTITLE' | translate }}</p>
      </div>
      @if (canEdit) {
        <button type="button" class="btn-primary" (click)="open({ kind: 'create', coop: null })"><app-icon name="plus" [size]="18" /> {{ 'COOPERATIVES.NEW' | translate }}</button>
      }
    </div>
    <form class="mt-5 flex gap-2" (ngSubmit)="search(text)" role="search">
      <input name="q" class="input w-64" [placeholder]="'COOPERATIVES.SEARCH' | translate" [(ngModel)]="text" [attr.aria-label]="'COMMON.SEARCH' | translate" />
      <button type="submit" class="btn-secondary" [attr.aria-label]="'COMMON.SEARCH' | translate"><app-icon name="search" [size]="18" /></button>
    </form>
    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="COOPERATIVES.EMPTY" />
      } @else {
        <div class="table-card">
          <table class="table @max-2xl:table-stack">
            <thead>
              <tr>
                <th>{{ 'COOPERATIVES.COL_NAME' | translate }}</th>
                <th>{{ 'ACCOUNT.CITY' | translate }}</th>
                <th class="text-end">{{ 'COOPERATIVES.COL_ARTISANS' | translate }}</th>
                <th>{{ 'COOPERATIVES.COL_CREATED' | translate }}</th>
                @if (canEdit) { <th></th> }
              </tr>
            </thead>
            <tbody>
              @for (c of list.items(); track c.id) {
                <tr>
                  <td class="cell-title font-semibold"><a class="text-primary hover:underline" [routerLink]="['/cooperatives', c.id]">{{ c.name }}</a>@if (c.publishedAt) { <span class="ms-2 text-xs font-normal text-green-700">{{ 'COOPERATIVE.ON_SITE' | translate }}</span> }</td>
                  <td [attr.data-label]="'ACCOUNT.CITY' | translate" class="text-sm">{{ c.city || '–' }}</td>
                  <td [attr.data-label]="'COOPERATIVES.COL_ARTISANS' | translate" class="text-end tabular-nums">{{ c.artisanCount }}</td>
                  <td [attr.data-label]="'COOPERATIVES.COL_CREATED' | translate" class="text-sm">{{ c.createdAt | day }} · {{ (c.createdByUserId ? 'COOPERATIVES.BY_ARTISAN' : 'COOPERATIVES.BY_STAFF') | translate }}</td>
                  @if (canEdit) {
                    <td class="whitespace-nowrap text-end">
                      <button type="button" class="btn-ghost" (click)="open({ kind: 'edit', coop: c })" [attr.aria-label]="'COOPERATIVES.EDIT' | translate" [title]="'COOPERATIVES.EDIT' | translate"><app-icon name="pencil" [size]="18" /></button>
                      <button type="button" class="btn-ghost" (click)="open({ kind: 'merge', coop: c })" [attr.aria-label]="'COOPERATIVES.MERGE' | translate" [title]="'COOPERATIVES.MERGE' | translate"><app-icon name="merge" [size]="18" /></button>
                      <button type="button" class="btn-ghost text-red-700" [disabled]="c.artisanCount > 0" (click)="open({ kind: 'delete', coop: c })" [attr.aria-label]="'COMMON.DELETE' | translate" [title]="(c.artisanCount > 0 ? 'COOPERATIVES.IN_USE' : 'COMMON.DELETE') | translate"><app-icon name="trash" [size]="18" /></button>
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>

    @if (dialog(); as d) {
      @switch (d.kind) {
        @case ('delete') {
          <app-reason-dialog title="COOPERATIVES.DELETE_TITLE" text="COOPERATIVES.DELETE_TEXT" [params]="{ name: d.coop!.name }" action="COMMON.DELETE" [danger]="true" [busy]="busy()" (confirm)="remove(d.coop!)" (cancel)="dialog.set(null)" />
        }
        @case ('merge') {
          <app-reason-dialog title="COOPERATIVES.MERGE_TITLE" text="COOPERATIVES.MERGE_TEXT" [params]="{ name: d.coop!.name, count: d.coop!.artisanCount }" action="COOPERATIVES.MERGE" [ready]="!!intoId()" [busy]="busy()" (confirm)="merge(d.coop!)" (cancel)="dialog.set(null)">
            <label class="label mt-4" for="into">{{ 'COOPERATIVES.MERGE_INTO' | translate }}</label>
            <input class="input" [placeholder]="'COOPERATIVES.SEARCH' | translate" [ngModel]="targetQuery()" (ngModelChange)="findTargets($event)" [attr.aria-label]="'COOPERATIVES.SEARCH' | translate" />
            <select id="into" class="input mt-2" size="6" [ngModel]="intoId()" (ngModelChange)="intoId.set($event)">
              @for (t of targetOptions(); track t.id) { <option [value]="t.id">{{ t.name }}{{ t.city ? ' (' + t.city + ')' : '' }} · {{ t.artisanCount }}</option> }
            </select>
          </app-reason-dialog>
        }
        @default {
          <app-reason-dialog [title]="d.kind === 'create' ? 'COOPERATIVES.NEW' : 'COOPERATIVES.EDIT'" action="COMMON.SAVE" [ready]="!!form.name.trim()" [busy]="busy()" (confirm)="save()" (cancel)="dialog.set(null)">
            <label class="label mt-4" for="cname">{{ 'COOPERATIVES.COL_NAME' | translate }}</label>
            <input id="cname" class="input" maxlength="120" [(ngModel)]="form.name" />
            @if (errors()['name']; as text) { <p class="field-error">{{ text | say }}</p> }
            <label class="label mt-3" for="ccity">{{ 'ACCOUNT.CITY' | translate }}</label>
            <input id="ccity" class="input" maxlength="80" [(ngModel)]="form.city" />
            @if (errors()['city']; as text) { <p class="field-error">{{ text | say }}</p> }
            @if (taken() !== null) {
              <p class="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                {{ 'COOPERATIVES.NAME_TAKEN' | translate }}
                @if (d.coop && taken()) { <button type="button" class="font-semibold underline" (click)="mergeIntoTaken(d.coop)">{{ 'COOPERATIVES.MERGE_INSTEAD' | translate }}</button> }
                @else if (!d.coop) { <button type="button" class="font-semibold underline" (click)="showTaken()">{{ 'COOPERATIVES.SHOW_IT' | translate }}</button> }
              </p>
            }
          </app-reason-dialog>
        }
      }
    }
  `,
})
export class CooperativesPage {
  private readonly access = inject(Access);
  private readonly router = inject(Router);
  private readonly content = inject(ContentService);
  private readonly toasts = inject(Toasts);

  /** The name searched, kept in the address. */
  readonly q = input<string>();

  protected readonly canEdit = this.access.can('COOPERATIVES_EDIT');
  protected text = '';
  protected readonly list = new PagedList<Cooperative>((q) => this.content.cooperatives(q), () => ({ q: this.q() }));
  protected readonly dialog = signal<Dialog | null>(null);
  protected readonly busy = signal(false);
  protected form = { name: '', city: '' };
  protected readonly errors = signal<Record<string, Message>>({});
  /** The id of the cooperative that already has the name typed. */
  protected readonly taken = signal<string | null>(null);
  protected readonly intoId = signal('');
  protected readonly targetQuery = signal('');
  private readonly targets = signal<Cooperative[]>([]);
  protected readonly targetOptions = computed(() => {
    const d = this.dialog();
    return this.targets().filter((t) => t.id !== d?.coop?.id);
  });

  constructor() {
    effect(() => {
      const q = this.q();
      untracked(() => {
        this.text = q ?? '';
        this.list.load();
      });
    });
  }

  protected search(name: string): void {
    setQuery(this.router, { q: name.trim() });
  }

  protected open(d: Dialog): void {
    this.form = { name: d.coop?.name ?? '', city: d.coop?.city ?? '' };
    this.taken.set(null);
    this.errors.set({});
    this.intoId.set('');
    this.targetQuery.set('');
    if (d.kind === 'merge') this.findTargets('');
    this.dialog.set(d);
  }

  protected findTargets(q: string): void {
    this.targetQuery.set(q);
    this.content.cooperatives({ q: q.trim(), limit: 50 }).subscribe({ next: (p) => this.targets.set(p.items), error: () => this.targets.set([]) });
  }

  protected save(): void {
    const d = this.dialog();
    if (!d || this.busy()) return;
    const name = this.form.name.trim();
    const city = textOrNull(this.form.city);
    this.busy.set(true);
    this.taken.set(null);
    this.errors.set({});
    (d.coop ? this.content.updateCooperative(d.coop.id, name, city) : this.content.createCooperative(name, city)).subscribe({
      next: () => this.done(d.coop ? 'COMMON.SAVED' : 'COOPERATIVES.CREATED'),
      error: (e: unknown) => {
        this.busy.set(false);
        const error = ApiError.from(e);
        if (error.code === 'COOPERATIVE_NAME_TAKEN') {
          this.taken.set(String(error.details?.['existingId'] ?? ''));
          return;
        }
        this.errors.set(fieldErrors(e));
        this.toasts.error(errorKey(e));
      },
    });
  }

  /** Opens the merge with the other one chosen: it says which of the two disappears before it does. */
  protected mergeIntoTaken(coop: Cooperative): void {
    const into = this.taken();
    if (!into) return;
    const name = this.form.name.trim();
    this.open({ kind: 'merge', coop });
    this.findTargets(name);
    this.intoId.set(into);
  }

  protected showTaken(): void {
    this.dialog.set(null);
    this.search(this.form.name);
  }

  protected merge(coop: Cooperative): void {
    const into = this.intoId();
    if (!into || this.busy()) return;
    this.busy.set(true);
    this.content.mergeCooperative(coop.id, into).subscribe({
      next: () => this.done('COOPERATIVES.MERGED'),
      error: (e: unknown) => this.failed(e),
    });
  }

  protected remove(coop: Cooperative): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.content.deleteCooperative(coop.id).subscribe({
      next: () => this.done('COOPERATIVES.DELETED'),
      error: (e: unknown) => this.failed(e),
    });
  }

  private done(message: string): void {
    this.busy.set(false);
    this.dialog.set(null);
    this.toasts.success(message);
    this.list.reload();
  }

  private failed(e: unknown): void {
    this.busy.set(false);
    this.dialog.set(null);
    this.toasts.error(errorKey(e, { COOPERATIVE_IN_USE: 'COOPERATIVES.IN_USE' }));
    this.list.reload();
  }
}
