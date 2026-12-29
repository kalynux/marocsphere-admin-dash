import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ListingRow, isProduct } from '@core/models/listing';
import { StatusBadge } from '@shared/ui/status-badge';
import { listingStatusClasses } from '@shared/utils/status-styles';

/** Where a listing stands: its owner's status, and what keeps a published one off the marketplace. */
@Component({
  selector: 'app-listing-state',
  imports: [TranslatePipe, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex flex-wrap gap-1' },
  template: `
    @if (deleted()) {
      <app-badge>{{ 'LISTING.DELETED' | translate }}</app-badge>
    } @else {
      <app-badge [tone]="statusClasses(item().status)">{{ 'LISTING_STATUS.' + item().status | translate }}</app-badge>
      @if (item().hiddenAt) { <app-badge [tone]="statusClasses('HIDDEN')">{{ 'LISTING.HIDDEN' | translate }}</app-badge> }
      @if (ownerNotShown()) { <app-badge [tone]="statusClasses('OWNER_NOT_SHOWN')">{{ (product() ? 'LISTING.ARTISAN_NOT_SHOWN' : 'LISTING.GUIDE_NOT_SHOWN') | translate }}</app-badge> }
    }
  `,
})
export class ListingState {
  readonly item = input.required<ListingRow>();
  readonly deleted = input(false);
  protected readonly product = computed(() => isProduct(this.item()));
  protected readonly ownerNotShown = computed(() => {
    const l = this.item();
    return l.status === 'PUBLISHED' && !(isProduct(l) ? l.artisanEnabled : l.guideListed);
  });
  protected readonly statusClasses = listingStatusClasses;
}
