import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { AuditEntry } from '@core/models/admin';
import { StaffService } from '@core/services/staff.service';
import { FilterChip } from '@shared/ui/filter-chip';
import { Pager } from '@shared/ui/pager';
import { LabelPipe, WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { fullName } from '@shared/utils/format';
import { currentLang } from '@shared/utils/lang';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';

/**
 * A day typed in a date field, as the instant it starts in Morocco at UTC+1 (the clock moves to
 * UTC+0 during Ramadan: a bound is then an hour off, which a filter can live with).
 */
export function dayStart(day: string): string | undefined {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T00:00:00+01:00`).toISOString() : undefined;
}

/** The day after, so a "to" date includes the whole day. */
export function dayEnd(day: string): string | undefined {
  const start = dayStart(day);
  return start ? new Date(new Date(start).getTime() + 86_400_000).toISOString() : undefined;
}

/** The name of an action in the texts: `POST /api/admin/artisans/{id}/suspend` → `POST_ARTISANS_ID_SUSPEND`. */
export function actionName(method: string, route: string): string {
  const path = route.replace(/^\/api\/admin\//, '').replace(/[^A-Za-z]+/g, '_').replace(/^_|_$/g, '');
  return `${method}_${path}`.toUpperCase();
}

/**
 * Every change made by staff through the admin API, and every reading of a reported message,
 * newest first: who, what, on what, when. An action without a text yet shows its method and route.
 */
@Component({
  selector: 'app-audit-page',
  imports: [FormsModule, TranslatePipe, FilterChip, LabelPipe, Pager, WhenPipe, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'AUDIT.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'AUDIT.SUBTITLE' | translate }}</p>
    <form class="mt-5 flex flex-wrap items-end gap-3" (ngSubmit)="apply()">
      <div>
        <label class="label" for="from">{{ 'AUDIT.FROM' | translate }}</label>
        <input id="from" name="from" type="date" class="input" [(ngModel)]="form.from" />
      </div>
      <div>
        <label class="label" for="to">{{ 'AUDIT.TO' | translate }}</label>
        <input id="to" name="to" type="date" class="input" [(ngModel)]="form.to" />
      </div>
      <div>
        <label class="label" for="target">{{ 'AUDIT.TARGET' | translate }}</label>
        <input id="target" name="target" class="input font-mono" [(ngModel)]="form.targetId" />
      </div>
      <button type="submit" class="btn-secondary">{{ 'AUDIT.APPLY' | translate }}</button>
    </form>
    @if (actorUserId()) {
      <div class="mt-3"><app-filter-chip label="AUDIT.FILTER_ACTOR" [value]="actorUserId()!" (clear)="set({ actorUserId: '' })" /></div>
    }
    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="AUDIT.EMPTY" />
      } @else {
        <div class="card overflow-x-auto p-0">
          <table class="table">
            <thead>
              <tr>
                <th>{{ 'AUDIT.COL_WHEN' | translate }}</th>
                <th>{{ 'AUDIT.COL_WHO' | translate }}</th>
                <th>{{ 'AUDIT.COL_WHAT' | translate }}</th>
                <th>{{ 'AUDIT.COL_TARGET' | translate }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (e of list.items(); track e.id) {
                <tr class="align-top">
                  <td class="whitespace-nowrap text-sm">{{ e.at | when }}</td>
                  <td class="text-sm">
                    @if (e.actor; as a) {
                      <button type="button" class="text-start font-semibold hover:text-primary" (click)="set({ actorUserId: a.id })">{{ name(e) || ('COMMON.CLOSED_ACCOUNT' | translate) }}</button>
                      <p class="text-xs text-muted-foreground">{{ 'ROLES.' + a.role | translate }}</p>
                    } @else {
                      <span class="text-muted-foreground">{{ 'COMMON.CLOSED_ACCOUNT' | translate }}</span>
                    }
                  </td>
                  <td class="text-sm">
                    @if (sentences()[e.id]; as sentence) { {{ sentence }} }
                    @else { <span class="font-mono text-xs"><span class="font-semibold">{{ e.method }}</span> {{ e.route }}</span> }
                    @if (e.permissions.length) {
                      <p class="text-xs text-muted-foreground">
                        @for (p of e.permissions; track p) { {{ p | label: 'PERMISSION.' }}{{ $last ? '' : ', ' }} }
                      </p>
                    }
                  </td>
                  <td class="text-sm">
                    @if (e.targetId) {
                      <button type="button" class="font-mono text-xs hover:text-primary" (click)="byTarget(e.targetId)">{{ e.targetId }}</button>
                    }
                  </td>
                  <td class="text-end">
                    <button type="button" class="btn-ghost text-xs" [attr.aria-expanded]="open() === e.id" (click)="open.set(open() === e.id ? null : e.id)">{{ 'AUDIT.DETAILS' | translate }}</button>
                  </td>
                </tr>
                @if (open() === e.id) {
                  <tr>
                    <td colspan="5"><pre class="overflow-x-auto rounded bg-muted p-3 text-xs">{{ json(e) }}</pre></td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>
  `,
})
export class AuditPage {
  private readonly staff = inject(StaffService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly lang = currentLang();

  readonly actorUserId = input<string>();
  readonly targetId = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();

  protected form = { from: '', to: '', targetId: '' };
  protected readonly open = signal<string | null>(null);
  protected readonly list = new PagedList<AuditEntry>(
    (q) => this.staff.audit(q),
    () => ({ actorUserId: this.actorUserId(), targetId: this.targetId(), from: dayStart(this.from() ?? ''), to: dayEnd(this.to() ?? '') }),
    50,
  );

  /** What each entry says, by its id; absent when the action has no text. */
  protected readonly sentences = computed(() => {
    this.lang();
    return Object.fromEntries(
      this.list.items().flatMap((e) => {
        const key = 'AUDIT_ACTION.' + actionName(e.method, e.route);
        const text = this.translate.instant(key) as string;
        return text && text !== key ? [[e.id, text]] : [];
      }),
    ) as Record<string, string | undefined>;
  });

  constructor() {
    effect(() => {
      this.actorUserId();
      this.targetId();
      this.from();
      this.to();
      untracked(() => {
        this.form = { from: this.from() ?? '', to: this.to() ?? '', targetId: this.targetId() ?? '' };
        this.list.load();
      });
    });
  }

  protected set(change: Record<string, string>): void {
    setQuery(this.router, change);
  }

  protected apply(): void {
    this.set({ from: this.form.from, to: this.form.to, targetId: this.form.targetId.trim() });
  }

  protected byTarget(id: string): void {
    this.set({ targetId: id });
  }

  protected name(e: AuditEntry): string {
    return fullName(e.actor?.firstName, e.actor?.lastName);
  }

  protected json(e: AuditEntry): string {
    return JSON.stringify({ action: `${e.method} ${e.route}`, requestId: e.requestId, status: e.status, pathVariables: e.pathVariables, details: e.details }, null, 2);
  }
}
