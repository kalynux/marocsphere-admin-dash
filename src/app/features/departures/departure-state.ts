import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Departure } from '@core/models/departure';
import { StatusBadge } from '@shared/ui/status-badge';
import { departureStateClasses } from '@shared/utils/status-styles';

/** Where a departure stands. */
@Component({
  selector: 'app-departure-state',
  imports: [TranslatePipe, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block' },
  template: `<app-badge [tone]="classes(state())">{{ 'DEPARTURE_STATE.' + state() | translate }}</app-badge>`,
})
export class DepartureState {
  readonly departure = input.required<Departure>();
  protected readonly state = computed(() => (this.departure().past && this.departure().status !== 'CANCELLED' ? 'OVER' : this.departure().status));
  protected readonly classes = departureStateClasses;
}
