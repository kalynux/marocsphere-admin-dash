import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { AppNotification } from '@core/models/account';
import { NotificationsService } from '@core/services/notifications.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';

/** A support agent's notifications, newest first. Opening one marks it read and shows its conversation. */
@Component({
  selector: 'app-notifications-page',
  imports: [TranslatePipe, Icon, Pager, WhenPipe, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="page-title">{{ 'NOTIFICATIONS.TITLE' | translate }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ 'NOTIFICATIONS.SUBTITLE' | translate }}</p>
      </div>
      <button type="button" class="btn-secondary" [disabled]="!service.unread() || busy()" (click)="readAll()">{{ 'NOTIFICATIONS.READ_ALL' | translate }}</button>
    </div>
    <div class="mt-5 flex gap-2">
      <button type="button" class="chip" [class.chip-active]="unread() !== 'true'" (click)="only('')">{{ 'REVIEWS.ALL' | translate }}</button>
      <button type="button" class="chip" [class.chip-active]="unread() === 'true'" (click)="only('true')">{{ 'NOTIFICATIONS.UNREAD' | translate }}</button>
    </div>
    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="NOTIFICATIONS.EMPTY" />
      } @else {
        <ul class="space-y-2">
          @for (n of list.items(); track n.id) {
            <li class="card flex items-start gap-3 p-4" [class.border-primary]="!n.read">
              <button type="button" class="min-w-0 flex-1 text-start hover:text-primary" (click)="open(n)">
                <span class="block text-sm" [class.font-semibold]="!n.read">
                  @if (n.kind === 'MESSAGE_RECEIVED') { {{ 'NOTIFICATIONS.MESSAGE_RECEIVED' | translate: { name: n.data['senderName'] || ('COMMON.CLOSED_ACCOUNT' | translate) } }} }
                  @else { {{ n.title }} }
                </span>
                <span class="mt-1 block truncate text-sm text-muted-foreground">{{ n.kind === 'MESSAGE_RECEIVED' ? n.data['preview'] : n.message }}</span>
                <span class="mt-1 block text-xs text-muted-foreground">{{ n.createdAt | when }}@if (!n.read) { · {{ 'NOTIFICATIONS.NOT_READ' | translate }} }</span>
              </button>
              <button type="button" class="btn-ghost" [disabled]="busy()" [attr.aria-label]="'COMMON.DELETE' | translate" [title]="'COMMON.DELETE' | translate" (click)="remove(n)"><app-icon name="trash" [size]="18" /></button>
            </li>
          }
        </ul>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>
  `,
})
export class NotificationsPage {
  protected readonly service = inject(NotificationsService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  /** `?unread=true` shows only what was not read. */
  readonly unread = input<string>();

  protected readonly busy = signal(false);
  protected readonly list = new PagedList<AppNotification>((q) => this.service.list(q), () => ({ unread: this.unread() === 'true' ? true : undefined }));

  constructor() {
    effect(() => {
      this.unread();
      untracked(() => this.list.load());
    });
  }

  protected only(unread: string): void {
    setQuery(this.router, { unread });
  }

  protected open(n: AppNotification): void {
    // Reading it is a detail: the page it points at opens whatever the answer is.
    if (!n.read) {
      this.service.markRead(n.id).subscribe({ next: (read) => this.list.replace(read, (a, b) => a.id === b.id), error: () => undefined });
    }
    if (n.refType === 'CONVERSATION' && n.refId) void this.router.navigate(['/inbox'], { queryParams: { conversation: n.refId } });
  }

  protected readAll(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.service.markAllRead().subscribe({ next: () => this.done(), error: (e: unknown) => this.failed(e) });
  }

  protected remove(n: AppNotification): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.service.remove(n.id).subscribe({
      next: () => this.done(),
      // Deleted in another tab: it leaves this list too.
      error: (e: unknown) => (ApiError.from(e).status === 404 ? this.done() : this.failed(e)),
    });
  }

  private done(): void {
    this.busy.set(false);
    this.list.reload();
  }

  private failed(e: unknown): void {
    this.busy.set(false);
    this.toasts.error(errorKey(e));
  }
}
