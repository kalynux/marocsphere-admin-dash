import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { PERMISSION_GROUPS, PermissionMatrix } from '@core/models/admin';
import { StaffService } from '@core/services/staff.service';
import { Icon } from '@shared/ui/icon';
import { StateView } from '@shared/ui/state';
import { TableRoles } from '@shared/ui/table-roles';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { fullName } from '@shared/utils/format';
import { valueOf } from '@shared/utils/resource';
import { matrixChanges, switchable } from './matrix';

/**
 * A member's permission matrix: their level's defaults, with what was granted or revoked. A
 * SUPER_ADMIN (or a DEVELOPER) changes it for someone below them; it applies from that person's
 * next request.
 */
@Component({
  selector: 'app-permissions-page',
  imports: [RouterLink, TranslatePipe, Icon, StateView, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a [routerLink]="['/team', id()]" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ name() || ('TEAM.TITLE' | translate) }}</a>
    @if (matrix(); as m) {
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="page-title">{{ 'MATRIX.TITLE' | translate }}</h1>
          <p class="mt-1 text-sm text-muted-foreground">{{ 'MATRIX.SUBTITLE' | translate: { name: name(), role: ('ROLES.' + m.member.role | translate) } }}</p>
        </div>
        @if (canEdit()) {
          <div class="flex gap-2">
            <button type="button" class="btn-ghost" [disabled]="saving() || !customised()" (click)="reset()">{{ 'MATRIX.RESET' | translate }}</button>
            <button type="button" class="btn-primary" [disabled]="saving() || !dirty()" (click)="save()">{{ (saving() ? 'COMMON.SAVING' : 'COMMON.SAVE') | translate }}</button>
          </div>
        }
      </div>
      @if (!canEdit()) {
        <p class="mt-4 rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">{{ (m.editable ? 'MATRIX.NO_MANAGE' : 'MATRIX.NOT_EDITABLE') | translate }}</p>
      }

      <div class="mt-6 space-y-6">
        @for (g of groups(); track g.group) {
          <section class="table-card">
            <h2 class="section-title px-4 pt-4">{{ 'PERMISSION_GROUP.' + g.group | translate }}</h2>
            <table class="table mt-2 @max-2xl:table-stack">
              <thead>
                <tr>
                  <th class="w-12">{{ 'MATRIX.HELD' | translate }}</th>
                  <th>{{ 'MATRIX.PERMISSION' | translate }}</th>
                  <th>{{ 'MATRIX.DEFAULT' | translate }}</th>
                  <th>{{ 'MATRIX.CHANGE' | translate }}</th>
                </tr>
              </thead>
              <tbody>
                @for (r of g.rows; track r.code) {
                  <tr>
                    <td class="cell-status">
                      <input
                        type="checkbox"
                        class="h-4 w-4"
                        [id]="'p-' + r.code"
                        [checked]="wanted().has(r.code)"
                        [disabled]="!canEdit() || !switchable(r, access.permissions())"
                        (change)="toggle(r.code)"
                      />
                    </td>
                    <td class="cell-title">
                      <label [for]="'p-' + r.code" class="font-medium">{{ 'PERMISSION.' + r.code | translate }}</label>
                      <p class="font-mono text-xs text-muted-foreground">{{ r.code }}{{ r.write ? '' : ' · ' + ('MATRIX.READ' | translate) }}</p>
                    </td>
                    <td [attr.data-label]="'MATRIX.DEFAULT' | translate" class="text-sm">{{ (r.byDefault ? 'COMMON.YES' : 'COMMON.NO') | translate }}</td>
                    <td [attr.data-label]="'MATRIX.CHANGE' | translate" class="text-sm">
                      @if (wanted().has(r.code) && !r.byDefault) { <span class="chip">{{ 'MATRIX.GRANTED' | translate }}</span> }
                      @if (!wanted().has(r.code) && r.byDefault) { <span class="chip">{{ 'MATRIX.REVOKED' | translate }}</span> }
                      @if (!r.grantable && !r.byDefault) {
                        <span class="text-xs text-muted-foreground">{{ 'MATRIX.ABOVE_CEILING' | translate }}</span>
                      } @else if (canEdit() && !switchable(r, access.permissions())) {
                        <span class="text-xs text-muted-foreground">{{ 'MATRIX.NOT_HELD' | translate }}</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </section>
        }
      </div>
    } @else if (missing()) {
      <app-state kind="empty" message="TEAM.NOT_FOUND" />
    } @else if (res.error()) {
      <app-state kind="error" [message]="errorOf()" (retry)="res.reload()" />
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class PermissionsPage {
  protected readonly access = inject(Access);
  private readonly staff = inject(StaffService);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();

  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.staff.matrix(params) });
  protected readonly matrix = linkedSignal<PermissionMatrix | null>(() => valueOf(this.res) ?? null);
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
  protected readonly errorOf = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));
  protected readonly name = computed(() => {
    const a = this.matrix()?.member.account;
    return a ? fullName(a.firstName, a.lastName) : '';
  });
  protected readonly canEdit = computed(() => !!this.matrix()?.editable && this.access.can('PERMISSIONS_MANAGE'));
  protected readonly groups = computed(() => {
    const rows = this.matrix()?.permissions ?? [];
    return PERMISSION_GROUPS.map((group) => ({ group, rows: rows.filter((r) => r.group === group) })).filter((g) => g.rows.length);
  });
  protected readonly wanted = signal<ReadonlySet<string>>(new Set());
  private readonly effective = computed(() => new Set((this.matrix()?.permissions ?? []).filter((r) => r.effective).map((r) => r.code)));
  protected readonly dirty = computed(() => {
    const a = this.wanted();
    const b = this.effective();
    return a.size !== b.size || [...a].some((c) => !b.has(c));
  });
  protected readonly customised = computed(() => (this.matrix()?.permissions ?? []).some((r) => r.granted || r.revoked));
  protected readonly saving = signal(false);
  protected readonly switchable = switchable;

  constructor() {
    effect(() => {
      const effective = this.effective();
      untracked(() => this.wanted.set(new Set(effective)));
    });
  }

  protected toggle(code: string): void {
    const next = new Set(this.wanted());
    if (next.has(code)) next.delete(code);
    else next.add(code);
    this.wanted.set(next);
  }

  protected save(): void {
    const m = this.matrix();
    if (!m) return;
    const { grants, revocations } = matrixChanges(m.permissions, this.wanted());
    this.send(grants, revocations);
  }

  protected reset(): void {
    this.send([], []);
  }

  private send(grants: string[], revocations: string[]): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.staff.saveMatrix(this.id(), grants, revocations).subscribe({
      next: (m) => {
        this.saving.set(false);
        this.matrix.set(m);
        this.toasts.success('MATRIX.SAVED');
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.toasts.error(errorKey(e, { VALIDATION_ERROR: 'MATRIX.ERROR_CEILING', AUTH_FORBIDDEN: 'MATRIX.ERROR_NOT_HELD' }));
      },
    });
  }
}
