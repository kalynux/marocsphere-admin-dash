import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Access } from '@core/auth/access';
import { PartnerApplication } from '@core/models/network';
import { NetworkService } from '@core/services/network.service';
import { TodoService } from '@core/services/todo.service';
import { Pager } from '@shared/ui/pager';
import { WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { PagedList } from '@shared/utils/paged-list';
import { CooperativeSelect } from './cooperative-select';

/** Those who ask to work with MarocSphere: accepted, they become a partner; what they wrote is erased either way. */
@Component({
  selector: 'app-partner-applications',
  imports: [TranslatePipe, CooperativeSelect, Pager, ReasonDialog, StatusBadge, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (list.items().length) {
      <section class="card mt-5">
        <h2 class="section-title">{{ 'NETWORK.APPLICATIONS' | translate: { count: list.meta()?.total ?? 0 } }}</h2>
        <p class="hint">{{ 'NETWORK.APPLICATIONS_HELP' | translate }}</p>
        <ul class="mt-2 divide-y divide-border text-sm">
          @for (a of list.items(); track a.id) {
            <li class="flex flex-wrap items-start justify-between gap-3 py-3">
              <div class="min-w-0">
                <p class="flex flex-wrap items-center gap-2"><span class="font-semibold wrap-anywhere" dir="auto">{{ a.name }}</span> <app-badge>{{ 'PARTNER_KIND.' + a.kind | translate }}</app-badge> <span class="text-muted-foreground">{{ a.city }}</span></p>
                <p class="mt-1 wrap-anywhere"><bdi>{{ a.contact }}</bdi>@if (a.licenceNumber) { · {{ 'NETWORK.LICENCE' | translate }} : <bdi>{{ a.licenceNumber }}</bdi> }</p>
                @if (a.message) { <p class="mt-1 whitespace-pre-line text-muted-foreground wrap-anywhere" dir="auto">{{ a.message }}</p> }
                <p class="mt-1 text-xs text-muted-foreground">{{ a.createdAt | when }}</p>
              </div>
              @if (canEdit()) {
                <div class="flex gap-2">
                  <button type="button" class="btn-ghost" (click)="ask(a, 'decline')">{{ 'NETWORK.DECLINE' | translate }}</button>
                  <button type="button" class="btn-primary" (click)="ask(a, 'accept')">{{ 'NETWORK.ACCEPT_THEM' | translate }}</button>
                </div>
              }
            </li>
          }
        </ul>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      </section>
    }
    @if (asked(); as a) {
      <app-reason-dialog
        [title]="a.what === 'accept' ? 'NETWORK.ACCEPT_THEM' : 'NETWORK.DECLINE'"
        [text]="a.what === 'accept' ? 'NETWORK.ACCEPT_THEM_TEXT' : 'NETWORK.DECLINE_TEXT'"
        [action]="a.what === 'accept' ? 'NETWORK.ACCEPT_THEM' : 'NETWORK.DECLINE'"
        [danger]="a.what === 'decline'"
        [ready]="a.what === 'decline' || a.of.kind !== 'COOPERATIVE' || !!cooperativeId()"
        [error]="refused()"
        [busy]="busy()"
        (confirm)="answer()"
        (cancel)="asked.set(null)"
      >
        @if (a.what === 'accept' && a.of.kind === 'COOPERATIVE') { <div class="mt-4"><app-cooperative-select [(value)]="cooperativeId" /></div> }
      </app-reason-dialog>
    }
  `,
})
export class PartnerApplications {
  private readonly network = inject(NetworkService);
  private readonly todo = inject(TodoService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);
  private readonly access = inject(Access);

  protected readonly canEdit = computed(() => this.access.can('COOPERATIVES_EDIT'));
  protected readonly list = new PagedList<PartnerApplication>((query) => this.network.applications(query), () => ({}), 10);
  protected readonly asked = signal<{ of: PartnerApplication; what: 'accept' | 'decline' } | null>(null);
  protected readonly cooperativeId = signal('');
  protected readonly refused = signal<Message>('');
  protected readonly busy = signal(false);

  constructor() {
    this.list.load();
  }

  protected ask(of: PartnerApplication, what: 'accept' | 'decline'): void {
    this.refused.set('');
    this.cooperativeId.set('');
    this.asked.set({ of, what });
  }

  protected answer(): void {
    const { of, what } = this.asked()!;
    const failed = (e: unknown): void => {
      this.busy.set(false);
      this.refused.set(errorKey(e));
    };
    this.busy.set(true);
    if (what === 'accept') {
      // On to their page: the papers to check, then their private link.
      this.network.accept(of.id, this.cooperativeId() || null).subscribe({
        next: (p) => {
          this.todo.refresh();
          void this.router.navigate(['/partners', p.id]);
        },
        error: failed,
      });
      return;
    }
    this.network.decline(of.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.asked.set(null);
        this.todo.refresh();
        this.list.load();
        this.toasts.success('NETWORK.DECLINED');
      },
      error: failed,
    });
  }
}
