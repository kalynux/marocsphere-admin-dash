import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AdminPlatformReview, PLATFORM_REVIEW_STATUSES } from '@core/models/admin';
import { ModerationService } from '@core/services/moderation.service';
import { Pager } from '@shared/ui/pager';
import { WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { reviewStatusClasses } from '@shared/utils/status-styles';
import { Stars } from './stars';

/**
 * What users say about MarocSphere itself. Only approved ones appear on the public site: staff
 * approve, reject (with an optional reason the author reads) or delete them.
 */
@Component({
  selector: 'app-platform-reviews-page',
  imports: [TranslatePipe, Pager, WhenPipe, ReasonDialog, StateView, StatusBadge, Stars],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'PLATFORM_REVIEWS.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'PLATFORM_REVIEWS.SUBTITLE' | translate }}</p>
    <div class="mt-5 flex flex-wrap gap-2">
      <button type="button" class="chip" [class.chip-active]="!status()" (click)="set('')">{{ 'REVIEWS.ALL' | translate }}</button>
      @for (s of statuses; track s) {
        <button type="button" class="chip" [class.chip-active]="status() === s" (click)="set(s)">{{ 'REVIEW_STATUS.' + s | translate }}</button>
      }
    </div>
    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="PLATFORM_REVIEWS.EMPTY" />
      } @else {
        <ul class="space-y-3">
          @for (r of list.items(); track r.id) {
            <li class="card">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p class="flex flex-wrap items-center gap-2">
                    <app-stars [rating]="r.rating" />
                    <span class="font-semibold">{{ r.authorName || ('COMMON.CLOSED_ACCOUNT' | translate) }}</span>
                    <span class="text-xs text-muted-foreground">{{ 'ROLES.' + r.role | translate }} · {{ r.email }}</span>
                    <app-badge [tone]="statusClasses(r.status)">{{ 'REVIEW_STATUS.' + r.status | translate }}</app-badge>
                  </p>
                  <p class="mt-1 text-xs text-muted-foreground">{{ r.createdAt | when }}</p>
                </div>
                <div class="flex flex-wrap gap-2">
                  @if (r.status !== 'APPROVED') { <button type="button" class="btn-primary" [disabled]="busy()" (click)="approve(r)">{{ 'PLATFORM_REVIEWS.APPROVE' | translate }}</button> }
                  @if (r.status !== 'REJECTED') { <button type="button" class="btn-secondary" (click)="dialog.set({ kind: 'reject', review: r })">{{ 'PLATFORM_REVIEWS.REJECT' | translate }}</button> }
                  <button type="button" class="btn-ghost text-red-700" (click)="dialog.set({ kind: 'remove', review: r })">{{ 'COMMON.DELETE' | translate }}</button>
                </div>
              </div>
              <p class="mt-3 whitespace-pre-line break-words text-sm">{{ r.comment }}</p>
              @if (r.rejectionReason) { <p class="mt-2 text-xs text-muted-foreground">{{ 'PLATFORM_REVIEWS.REJECTED_BECAUSE' | translate }} {{ r.rejectionReason }}</p> }
            </li>
          }
        </ul>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>
    @if (dialog(); as d) {
      @if (d.kind === 'reject') {
        <app-reason-dialog title="PLATFORM_REVIEWS.REJECT_TITLE" text="PLATFORM_REVIEWS.REJECT_TEXT" action="PLATFORM_REVIEWS.REJECT" [askReason]="true" [busy]="busy()" (confirm)="reject(d.review, $event)" (cancel)="dialog.set(null)" />
      } @else {
        <app-reason-dialog title="PLATFORM_REVIEWS.DELETE_TITLE" text="PLATFORM_REVIEWS.DELETE_TEXT" action="COMMON.DELETE" [danger]="true" [busy]="busy()" (confirm)="remove(d.review)" (cancel)="dialog.set(null)" />
      }
    }
  `,
})
export class PlatformReviewsPage {
  private readonly moderation = inject(ModerationService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  readonly status = input<string>();

  protected readonly statuses = PLATFORM_REVIEW_STATUSES;
  protected readonly statusClasses = reviewStatusClasses;
  protected readonly busy = signal(false);
  protected readonly dialog = signal<{ kind: 'reject' | 'remove'; review: AdminPlatformReview } | null>(null);
  protected readonly list = new PagedList<AdminPlatformReview>((q) => this.moderation.platformReviews(q), () => ({ status: this.status() }));

  constructor() {
    effect(() => {
      this.status();
      untracked(() => this.list.load());
    });
  }

  protected set(status: string): void {
    setQuery(this.router, { status });
  }

  protected approve(r: AdminPlatformReview): void {
    this.run(this.moderation.approve(r.id), 'PLATFORM_REVIEWS.APPROVED_OK');
  }

  protected reject(r: AdminPlatformReview, reason: string): void {
    this.run(this.moderation.reject(r.id, reason || null), 'PLATFORM_REVIEWS.REJECTED_OK');
  }

  protected remove(r: AdminPlatformReview): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.moderation.remove(r.id).subscribe({
      next: () => this.done('PLATFORM_REVIEWS.DELETED_OK'),
      error: (e: unknown) => this.failed(e),
    });
  }

  private run(request: ReturnType<ModerationService['approve']>, message: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    request.subscribe({ next: () => this.done(message), error: (e: unknown) => this.failed(e) });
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
    this.toasts.error(errorKey(e));
    this.list.reload();
  }
}
