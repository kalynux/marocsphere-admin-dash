import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { StaffDeparture } from '@core/models/departure';
import { Icon } from '@shared/ui/icon';
import { DepartureForm } from './departure-form';

/** Staff open a departure for a cooperative, which has no account. */
@Component({
  selector: 'app-new-departure-page',
  imports: [RouterLink, TranslatePipe, DepartureForm, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/departures" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'DEPARTURES.TITLE' | translate }}</a>
    <h1 class="page-title mt-2">{{ 'DEPARTURES.NEW' | translate }}</h1>
    <p class="mb-5 mt-1 max-w-2xl text-sm text-muted-foreground">{{ 'DEPARTURES.NEW_HELP' | translate }}</p>
    <app-departure-form (saved)="opened($event)" />
  `,
})
export class NewDeparturePage {
  private readonly router = inject(Router);

  protected opened(d: StaffDeparture): void {
    void this.router.navigate(['/departures', d.departure.id], { replaceUrl: true });
  }
}
