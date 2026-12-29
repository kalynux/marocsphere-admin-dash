import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable, map, of } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { Session } from '@core/auth/session';
import { StaffAction, mayActOn } from '@core/auth/staff-rules';
import { ManagedAccount } from '@core/models/account';
import { StaffMember, SupportAgent } from '@core/models/admin';
import { StaffService } from '@core/services/staff.service';
import { Icon } from '@shared/ui/icon';
import { DayPipe, SayPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { fullName, textOrNull } from '@shared/utils/format';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';
import { AccountEmail } from '../accounts/account-email';
import { accountStatusClasses } from '@shared/utils/status-styles';

/**
 * One staff member: identity, status and, for a support agent, their profile. What may be done
 * follows the target's role and the viewer's permissions; nobody changes themselves here.
 */
@Component({
  selector: 'app-member-page',
  imports: [FormsModule, RouterLink, TranslatePipe, AccountEmail, Icon, DayPipe, WhenPipe, ReasonDialog, StateView, StatusBadge, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/team" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'TEAM.TITLE' | translate }}</a>
    @if (member(); as m) {
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="page-title flex flex-wrap items-center gap-2">
            {{ name() || ('COMMON.CLOSED_ACCOUNT' | translate) }}
            <app-badge [tone]="statusClasses(m.account.status)">{{ 'ACCOUNT_STATUS.' + m.account.status | translate }}</app-badge>
          </h1>
          <p class="mt-1 text-sm text-muted-foreground">
            {{ 'ROLES.' + m.role | translate }} ·
            {{ m.level === null ? ('TEAM.READ_ONLY' | translate) : ('TEAM.LEVEL' | translate: { level: m.level }) }} ·
            {{ m.account.email }} · {{ 'ACCOUNT.SINCE' | translate: { date: (m.account.createdAt | day) } }} ·
            {{ m.account.lastLoginAt ? ('ACCOUNT.LAST_LOGIN' | translate: { at: (m.account.lastLoginAt | when) }) : ('ACCOUNT.NEVER_SIGNED_IN' | translate) }}
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          @if (access.can('PERMISSIONS_VIEW')) {
            <a class="btn-secondary" [routerLink]="['/team', m.id, 'permissions']"><app-icon name="key" [size]="18" /> {{ 'TEAM.PERMISSIONS' | translate }}</a>
          }
          @if (m.account.status !== 'CLOSED') {
            @if (may('SUSPEND')) {
              @if (m.account.status === 'SUSPENDED') {
                <button type="button" class="btn-secondary" [disabled]="busy()" (click)="reactivate()">{{ 'ACCOUNT.REACTIVATE' | translate }}</button>
              } @else {
                <button type="button" class="btn-secondary" (click)="dialog.set('suspend')">{{ 'ACCOUNT.SUSPEND' | translate }}</button>
              }
            }
            @if (may('CLOSE')) {
              <button type="button" class="btn-danger" (click)="dialog.set('close')">{{ 'ACCOUNT.CLOSE' | translate }}</button>
            }
          }
        </div>
      </div>

      @if (self()) {
        <p class="mt-4 rounded-lg bg-muted px-4 py-3 text-sm">{{ 'TEAM.SELF' | translate }} <a routerLink="/profile" class="font-semibold text-primary hover:underline">{{ 'NAV.PROFILE' | translate }}</a></p>
      }
      @if (m.account.status !== 'CLOSED') {
        <app-account-email [account]="m.account" [editable]="editable()" (changed)="accountChanged($event)" (stale)="res.reload()" />
      }
      @if (m.account.status === 'SUSPENDED') {
        <p class="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {{ 'ACCOUNT.SUSPENDED_ON' | translate: { at: (m.account.suspendedAt | when) } }}
          @if (m.account.suspendedReason) { — {{ m.account.suspendedReason }} }
        </p>
      }

      <form class="mt-6 space-y-6" (ngSubmit)="save()">
        <fieldset class="space-y-6" [disabled]="!editable()">
          <section class="card space-y-4">
            <h2 class="section-title">{{ 'ACCOUNT.IDENTITY' | translate }}</h2>
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label class="label" for="first">{{ 'ACCOUNT.FIRST_NAME' | translate }}</label>
                <input id="first" name="first" class="input" maxlength="80" required [(ngModel)]="form.firstName" />
                @if (err('firstName')) { <p class="field-error">{{ err('firstName') | say }}</p> }
              </div>
              <div>
                <label class="label" for="last">{{ 'ACCOUNT.LAST_NAME' | translate }}</label>
                <input id="last" name="last" class="input" maxlength="80" required [(ngModel)]="form.lastName" />
                @if (err('lastName')) { <p class="field-error">{{ err('lastName') | say }}</p> }
              </div>
              <div>
                <label class="label" for="phone">{{ 'ACCOUNT.PHONE' | translate }}</label>
                <input id="phone" name="phone" type="tel" class="input" maxlength="30" [(ngModel)]="form.phone" />
                @if (err('phone')) { <p class="field-error">{{ err('phone') | say }}</p> }
              </div>
              <div>
                <label class="label" for="lang">{{ 'ACCOUNT.LANGUAGE' | translate }}</label>
                <select id="lang" name="lang" class="input" [(ngModel)]="form.preferredLanguage">
                  <option value="fr">Français</option>
                  <option value="en">English</option>
                  <option value="ar">العربية</option>
                  <option value="es">Español</option>
                </select>
              </div>
            </div>
          </section>
          @if (m.role === 'SUPPORT') {
            <section class="card space-y-4">
              <h2 class="section-title">{{ 'TEAM.SUPPORT_PROFILE' | translate }}</h2>
              @if (agent.isLoading()) {
                <app-state kind="loading" />
              } @else if (!agentProfile()) {
                <app-state kind="error" message="TEAM.PROFILE_MISSING" (retry)="agent.reload()" />
              } @else {
                <div class="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label class="label" for="spec">{{ 'TEAM.SPECIALTY' | translate }}</label>
                    <input id="spec" name="spec" class="input" maxlength="120" [(ngModel)]="form.specialty" />
                  </div>
                  <div>
                    <label class="label" for="area">{{ 'ACCOUNT.COVERAGE' | translate }}</label>
                    <input id="area" name="area" class="input" maxlength="120" [(ngModel)]="form.coverageArea" />
                  </div>
                </div>
              }
            </section>
          }
        </fieldset>
        @if (editable()) {
          <div class="flex justify-end">
            <button type="submit" class="btn-primary" [disabled]="saving() || !form.firstName.trim() || !form.lastName.trim()">{{ (saving() ? 'COMMON.SAVING' : 'COMMON.SAVE') | translate }}</button>
          </div>
        }
      </form>

      @switch (dialog()) {
        @case ('suspend') {
          <app-reason-dialog title="ACCOUNT.SUSPEND_TITLE" hint="COMMON.STAFF_READ" [text]="m.role === 'SUPPORT' ? 'TEAM.SUSPEND_AGENT_TEXT' : 'TEAM.SUSPEND_TEXT'" action="ACCOUNT.SUSPEND" [askReason]="true" [busy]="busy()" (confirm)="suspend($event)" (cancel)="dialog.set(null)" />
        }
        @case ('close') {
          <app-reason-dialog title="ACCOUNT.CLOSE_TITLE" [text]="m.role === 'SUPPORT' ? 'TEAM.CLOSE_AGENT_TEXT' : 'ACCOUNT.CLOSE_TEXT'" action="ACCOUNT.CLOSE" [danger]="true" [busy]="busy()" (confirm)="close()" (cancel)="dialog.set(null)" />
        }
      }
    } @else if (missing()) {
      <app-state kind="empty" message="TEAM.NOT_FOUND" />
    } @else if (res.error()) {
      <app-state kind="error" [message]="errorOf()" (retry)="res.reload()" />
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class MemberPage {
  protected readonly access = inject(Access);
  private readonly session = inject(Session);
  private readonly staff = inject(StaffService);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();

  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.staff.get(params) });
  protected readonly member = linkedSignal<StaffMember | null>(() => valueOf(this.res) ?? null);
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
  protected readonly errorOf = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));
  /** A support agent's profile, found by their email (its id is not the account id). */
  protected readonly agent = rxResource({
    params: () => {
      const m = this.member();
      return m?.role === 'SUPPORT' && m.account.status !== 'CLOSED' ? { userId: m.account.userId, email: m.account.email } : null;
    },
    stream: ({ params }): Observable<SupportAgent | null> =>
      params
        ? this.staff.agents({ q: params.email, status: '', limit: 20 }).pipe(map((p) => p.items.find((a) => a.account.userId === params.userId) ?? null))
        : of(null),
  });

  protected readonly agentProfile = computed(() => valueOf(this.agent) ?? null);

  protected readonly self = computed(() => this.member()?.id === this.session.user()?.id);
  protected readonly name = computed(() => {
    const m = this.member();
    return m ? fullName(m.account.firstName, m.account.lastName) : '';
  });
  protected readonly editable = computed(() => {
    const m = this.member();
    return !!m && m.account.status !== 'CLOSED' && this.may('EDIT');
  });

  protected form = { firstName: '', lastName: '', phone: '', preferredLanguage: 'fr', specialty: '', coverageArea: '' };
  protected readonly errors = signal<Record<string, Message>>({});
  protected readonly saving = signal(false);
  protected readonly busy = signal(false);
  protected readonly dialog = signal<'suspend' | 'close' | null>(null);
  protected readonly statusClasses = accountStatusClasses;

  constructor() {
    effect(() => {
      const m = this.member();
      const a = valueOf(this.agent) ?? null;
      untracked(() => {
        this.form = {
          firstName: m?.account.firstName ?? '',
          lastName: m?.account.lastName ?? '',
          phone: m?.account.phone ?? '',
          preferredLanguage: m?.account.preferredLanguage ?? 'fr',
          specialty: a?.specialty ?? '',
          coverageArea: a?.coverageArea ?? '',
        };
      });
    });
  }

  protected may(action: StaffAction): boolean {
    const m = this.member();
    return !!m && mayActOn(this.access.permissions(), m.role, action, this.self());
  }

  protected err(path: string): Message {
    const e = this.errors();
    return e[path] ?? e['account.' + path] ?? '';
  }

  protected save(): void {
    const m = this.member();
    if (!m || this.saving()) return;
    const f = this.form;
    const identity = {
      firstName: f.firstName.trim(),
      lastName: f.lastName.trim(),
      phone: textOrNull(f.phone),
      nationality: m.account.nationality,
      preferredLanguage: textOrNull(f.preferredLanguage),
    };
    const agent = valueOf(this.agent);
    this.saving.set(true);
    this.errors.set({});
    const done = () => {
      this.saving.set(false);
      this.toasts.success('COMMON.SAVED');
      this.res.reload();
      this.agent.reload();
    };
    const failed = (e: unknown) => {
      this.saving.set(false);
      this.errors.set(fieldErrors(e));
      this.toasts.error(errorKey(e));
    };
    if (m.role === 'SUPPORT' && agent) {
      this.staff
        .updateAgent(agent.id, { account: identity, profile: { specialty: textOrNull(f.specialty), coverageArea: textOrNull(f.coverageArea) } })
        .subscribe({ next: done, error: failed });
    } else {
      this.staff.update(m.id, identity).subscribe({ next: done, error: failed });
    }
  }

  protected accountChanged(account: ManagedAccount): void {
    this.member.update((m) => (m ? { ...m, account } : m));
  }

  protected suspend(reason: string): void {
    this.act(this.staff.suspend(this.id(), reason || null), 'ACCOUNT.SUSPENDED');
  }

  protected reactivate(): void {
    this.act(this.staff.reactivate(this.id()), 'ACCOUNT.REACTIVATED');
  }

  protected close(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.staff.close(this.id()).subscribe({
      next: () => {
        this.busy.set(false);
        this.dialog.set(null);
        this.toasts.success('ACCOUNT.CLOSED');
        this.res.reload();
      },
      error: (e: unknown) => this.failed(e),
    });
  }

  private act(request: Observable<StaffMember>, done: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    request.subscribe({
      next: (m) => {
        this.busy.set(false);
        this.dialog.set(null);
        this.member.set(m);
        this.toasts.success(done);
      },
      error: (e: unknown) => this.failed(e),
    });
  }

  private failed(e: unknown): void {
    this.busy.set(false);
    this.dialog.set(null);
    this.toasts.error(errorKey(e));
    this.res.reload();
  }
}
