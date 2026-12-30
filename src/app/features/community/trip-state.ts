import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { TripGroup } from '@core/models/trip-group';
import { StatusBadge } from '@shared/ui/status-badge';
import { postStateClasses } from '@shared/utils/status-styles';

/** Whether travellers can still find a group and join it. */
@Component({
  selector: 'app-trip-state',
  imports: [TranslatePipe, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block' },
  template: `<app-badge [tone]="classes(tone())">{{ 'TRIP_STATE.' + state() | translate }}</app-badge>`,
})
export class TripState {
  readonly trip = input.required<TripGroup>();
  protected readonly state = computed(() => {
    const t = this.trip();
    if (t.hiddenAt) return 'HIDDEN';
    if (t.status === 'CLOSED') return 'CLOSED';
    return t.onSite ? 'ON_SITE' : 'OFF_SITE';
  });
  protected readonly tone = computed(() => (this.state() === 'HIDDEN' ? 'HIDDEN' : this.state() === 'ON_SITE' ? 'ON_SITE' : 'AUTHOR_OFF'));
  protected readonly classes = postStateClasses;
}
