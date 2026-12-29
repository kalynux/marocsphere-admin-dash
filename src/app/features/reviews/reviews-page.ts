import { ChangeDetectionStrategy, Component, effect, inject, input, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AdminReview } from '@core/models/admin';
import { ModerationService } from '@core/services/moderation.service';
import { FilterChip } from '@shared/ui/filter-chip';
import { Pager } from '@shared/ui/pager';
import { StateView } from '@shared/ui/state';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { ReviewCard } from './review-card';

/** Clients' reviews of artisans and guides. */
@Component({
  selector: 'app-reviews-page',
  imports: [FormsModule, TranslatePipe, FilterChip, Pager, ReviewCard, StateView],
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
      <select class="input w-auto" [ngModel]="sort() ?? ''" (ngModelChange)="set({ sort: $event })" [attr.aria-label]="'REVIEWS.SORT' | translate">
        <option value="">{{ 'REVIEWS.NEWEST' | translate }}</option>
        <option value="rating_asc">{{ 'REVIEWS.LOWEST' | translate }}</option>
        <option value="rating_desc">{{ 'REVIEWS.HIGHEST' | translate }}</option>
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
            <li><app-review-card [review]="r" (changed)="replace($event)" (stale)="list.reload()" /></li>
          }
        </ul>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>
  `,
})
export class ReviewsPage {
  private readonly moderation = inject(ModerationService);
  private readonly router = inject(Router);

  readonly hidden = input<string>();
  readonly targetType = input<string>();
  readonly targetId = input<string>();
  readonly clientId = input<string>();
  readonly rating = input<string>();
  readonly sort = input<string>();

  protected readonly list = new PagedList<AdminReview>(
    (q) => this.moderation.reviews(q),
    () => ({ hidden: this.hidden(), targetType: this.targetType(), targetId: this.targetId(), clientId: this.clientId(), rating: this.rating(), sort: this.sort() }),
  );

  constructor() {
    effect(() => {
      this.hidden();
      this.targetType();
      this.targetId();
      this.clientId();
      this.rating();
      this.sort();
      untracked(() => this.list.load());
    });
  }

  protected set(change: Record<string, string>): void {
    setQuery(this.router, change);
  }

  protected replace(updated: AdminReview): void {
    this.list.replace(updated, (a, b) => a.id === b.id);
  }
}
