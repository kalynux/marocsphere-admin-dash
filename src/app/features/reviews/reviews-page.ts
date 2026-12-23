import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Access } from '@core/auth/access';
import { AdminReview } from '@core/models/admin';
import { ModerationService } from '@core/services/moderation.service';
import { FilterChip } from '@shared/ui/filter-chip';
import { Pager } from '@shared/ui/pager';
import { WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { Stars } from './stars';

/** Clients' reviews of artisans and guides. Staff hide one (with a reason) or show it again. */
@Component({
  selector: 'app-reviews-page',
  imports: [FormsModule, RouterLink, TranslatePipe, FilterChip, Pager, WhenPipe, ReasonDialog, StateView, Stars],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'REVIEWS.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'REVIEWS.SUBTITLE' | translate }}</p>
    <div class="mt-5 flex flex-wrap items-center gap-2">
      <button type="button" class="chip" [class.chip-active]="!hidden()" (click)="set({ hidden: '' })">{{ 'REVIEWS.ALL' | translate }}</button>
      <button type="button" class="chip" [class.chip-active]="hidden() === 'false'" (click)="set({ hidden: 'false' })">{{ 'REVIEWS.VISIBLE' | translate }}</button>
      <button type="button" class="chip" [class.chip-active]="hidden() === 'true'" (click)="set({ hidden: 'true' })">{{ 'REVIEWS.HIDDEN' | translate }}</button>
      <select class="input w-auto" [ngModel]="targetType() ?? ''" (ngModelChange)="set({ targetType: $event })" [attr.aria-label]="'REVIEWS.ABOUT' | translate">
        <option value="">{{ 'REVIEWS.ANYONE' | translate }}</option>
        <option value="ARTISAN">{{ 'ROLES.ARTISAN' | translate }}</option>
        <option value="GUIDE">{{ 'ROLES.GUIDE' | translate }}</option>
      </select>
      <select class="input w-auto" [ngModel]="rating() ?? ''" (ngModelChange)="set({ rating: $event })" [attr.aria-label]="'REVIEWS.RATING' | translate">
        <option value="">{{ 'REVIEWS.ANY_RATING' | translate }}</option>
        @for (r of [1, 2, 3, 4, 5]; track r) { <option [value]="'' + r">{{ r }} ★</option> }
      </select>
      @if (targetId()) { <app-filter-chip label="REVIEWS.FILTER_TARGET" [value]="targetId()!" (clear)="set({ targetId: '' })" /> }
      @if (clientId()) { <app-filter-chip label="REVIEWS.FILTER_AUTHOR" [value]="clientId()!" (clear)="set({ clientId: '' })" /> }
    </div>
    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="REVIEWS.EMPTY" />
      } @else {
        <ul class="space-y-3">
          @for (r of list.items(); track r.id) {
            <li class="card" [class.opacity-70]="r.hiddenAt">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p class="flex flex-wrap items-center gap-2">
                    <app-stars [rating]="r.rating" />
                    <a class="font-semibold hover:text-primary" [routerLink]="['/accounts', r.target.type === 'GUIDE' ? 'guides' : 'artisans', r.target.id]">{{ r.target.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</a>
                    <span class="text-xs text-muted-foreground">{{ 'ROLES.' + r.target.type | translate }}</span>
                  </p>
                  <p class="mt-1 text-xs text-muted-foreground">{{ 'REVIEWS.BY' | translate: { name: r.author?.name || ('COMMON.CLOSED_ACCOUNT' | translate), at: (r.createdAt | when) } }}</p>
                </div>
                @if (access.can('REVIEWS_MODERATE')) {
                  @if (r.hiddenAt) {
                    <button type="button" class="btn-secondary" [disabled]="busy()" (click)="unhide(r)">{{ 'REVIEWS.UNHIDE' | translate }}</button>
                  } @else {
                    <button type="button" class="btn-secondary" (click)="hiding.set(r)">{{ 'REVIEWS.HIDE' | translate }}</button>
                  }
                }
              </div>
              @if (r.comment) { <p class="mt-3 whitespace-pre-line text-sm">{{ r.comment }}</p> }
              @if (r.hiddenAt) {
                <p class="mt-3 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">{{ 'REVIEWS.HIDDEN_ON' | translate: { at: (r.hiddenAt | when) } }}{{ r.hiddenReason ? ' — ' + r.hiddenReason : '' }}</p>
              }
            </li>
          }
        </ul>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>
    @if (hiding()) {
      <app-reason-dialog title="REVIEWS.HIDE_TITLE" text="REVIEWS.HIDE_TEXT" action="REVIEWS.HIDE" [needsReason]="true" [busy]="busy()" (confirm)="hide($event)" (cancel)="hiding.set(null)" />
    }
  `,
})
export class ReviewsPage {
  protected readonly access = inject(Access);
  private readonly moderation = inject(ModerationService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  readonly hidden = input<string>();
  readonly targetType = input<string>();
  readonly targetId = input<string>();
  readonly clientId = input<string>();
  readonly rating = input<string>();

  protected readonly hiding = signal<AdminReview | null>(null);
  protected readonly busy = signal(false);
  protected readonly list = new PagedList<AdminReview>(
    (q) => this.moderation.reviews(q),
    () => ({ hidden: this.hidden(), targetType: this.targetType(), targetId: this.targetId(), clientId: this.clientId(), rating: this.rating() }),
  );

  constructor() {
    effect(() => {
      this.hidden();
      this.targetType();
      this.targetId();
      this.clientId();
      this.rating();
      untracked(() => this.list.load());
    });
  }

  protected set(change: Record<string, string>): void {
    setQuery(this.router, change);
  }

  protected hide(reason: string): void {
    const r = this.hiding();
    if (!r) return;
    this.run(this.moderation.hide(r.id, reason), 'REVIEWS.HIDDEN_OK');
  }

  protected unhide(r: AdminReview): void {
    this.run(this.moderation.unhide(r.id), 'REVIEWS.UNHIDDEN_OK');
  }

  private run(request: ReturnType<ModerationService['unhide']>, done: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    request.subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.hiding.set(null);
        this.list.replace(updated, (a, b) => a.id === b.id);
        this.toasts.success(done);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.hiding.set(null);
        this.toasts.error(errorKey(e));
        this.list.reload();
      },
    });
  }
}
