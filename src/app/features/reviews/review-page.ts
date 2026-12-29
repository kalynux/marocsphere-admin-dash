import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { AdminReview } from '@core/models/admin';
import { ModerationService } from '@core/services/moderation.service';
import { Icon } from '@shared/ui/icon';
import { StateView } from '@shared/ui/state';
import { valueOf } from '@shared/utils/resource';
import { ReviewCard } from './review-card';

/** One review, opened from a reported item. */
@Component({
  selector: 'app-review-page',
  imports: [RouterLink, TranslatePipe, Icon, ReviewCard, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/reviews" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'REVIEWS.TITLE' | translate }}</a>
    <h1 class="page-title mt-2">{{ 'REPORT_ITEM.REVIEW' | translate }}</h1>
    <div class="mt-4">
      @if (review(); as r) {
        <app-review-card [review]="r" (changed)="review.set($event)" (stale)="res.reload()" />
      } @else if (missing()) {
        <app-state kind="empty" message="REVIEWS.NOT_FOUND" />
      } @else if (res.error()) {
        <app-state kind="error" (retry)="res.reload()" />
      } @else {
        <app-state kind="loading" />
      }
    </div>
  `,
})
export class ReviewPage {
  private readonly moderation = inject(ModerationService);

  readonly id = input.required<string>();

  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.moderation.review(params) });
  protected readonly review = linkedSignal<AdminReview | null>(() => valueOf(this.res) ?? null);
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
}
