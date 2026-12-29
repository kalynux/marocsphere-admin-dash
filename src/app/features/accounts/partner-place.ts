import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { VisitPoint } from '@core/models/admin';
import { WhenPipe } from '@shared/ui/pipes';

/** Where travellers may come: set by the artisan or the guide only, staff just see it. */
@Component({
  selector: 'app-partner-place',
  imports: [TranslatePipe, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section class="card">
      <h2 class="section-title">{{ 'VISIT_POINT.TITLE' | translate }}</h2>
      @if (point(); as p) {
        <p class="mt-2 text-sm">{{ (p.shownAt ? 'VISIT_POINT.SHOWN' : 'VISIT_POINT.NOT_SHOWN') | translate: { at: (p.shownAt | when) } }}</p>
        <dl class="mt-3 space-y-2 text-sm">
          <div class="flex flex-wrap justify-between gap-x-3"><dt class="text-muted-foreground">{{ 'VISIT_POINT.DIRECTIONS' | translate }}</dt><dd class="break-words">{{ p.directions || '–' }}</dd></div>
          <div class="flex flex-wrap justify-between gap-x-3"><dt class="text-muted-foreground">{{ 'VISIT_POINT.HOURS' | translate }}</dt><dd class="break-words">{{ p.hours || '–' }}</dd></div>
          <div class="flex flex-wrap justify-between gap-x-3">
            <dt class="text-muted-foreground">{{ 'VISIT_POINT.POINT' | translate }}</dt>
            <dd><a class="font-mono text-primary hover:underline" [href]="map()" target="_blank" rel="noopener noreferrer">{{ p.latitude }}, {{ p.longitude }}</a></dd>
          </div>
        </dl>
      } @else {
        <p class="mt-2 text-sm text-muted-foreground">{{ 'VISIT_POINT.NONE' | translate }}</p>
      }
      <p class="hint">{{ 'VISIT_POINT.HINT' | translate }}</p>
    </section>
  `,
})
export class PartnerPlace {
  readonly point = input.required<VisitPoint | null>();
  protected readonly map = computed(() => {
    const p = this.point();
    return p ? `https://www.openstreetmap.org/?mlat=${p.latitude}&mlon=${p.longitude}#map=17/${p.latitude}/${p.longitude}` : '';
  });
}
