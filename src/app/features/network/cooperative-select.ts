import { ChangeDetectionStrategy, Component, computed, inject, model } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { ContentService } from '@core/services/content.service';
import { valueOf } from '@shared/utils/resource';

/** Which cooperative of the site a private page belongs to. */
@Component({
  selector: 'app-cooperative-select',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="label" for="cooperative">{{ 'NETWORK.COOPERATIVE' | translate }}</label>
    <select id="cooperative" class="input" (change)="value.set($any($event.target).value)">
      <option value="" [selected]="!value()">{{ 'NETWORK.CHOOSE' | translate }}</option>
      @for (c of cooperatives(); track c.id) { <option [value]="c.id" [selected]="c.id === value()">{{ c.name }} · {{ c.city }}</option> }
    </select>
    <p class="hint">{{ 'NETWORK.COOPERATIVE_HINT' | translate }}</p>
  `,
})
export class CooperativeSelect {
  readonly value = model('');
  private readonly content = inject(ContentService);
  private readonly res = rxResource({ stream: () => this.content.cooperatives({ limit: 100 }) });
  protected readonly cooperatives = computed(() => valueOf(this.res)?.items ?? []);
}
