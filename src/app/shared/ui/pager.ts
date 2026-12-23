import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PageMeta } from '@core/api/api';

/** Previous / next under a paged list; hidden when everything fits on one page. */
@Component({
  selector: 'app-pager',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (meta(); as m) {
      @if (m.pages > 1) {
        <nav class="mt-4 flex items-center justify-between text-sm">
          <button type="button" class="btn-ghost" [disabled]="m.page <= 1" (click)="go.emit(m.page - 1)">{{ 'COMMON.PREVIOUS' | translate }}</button>
          <span class="text-muted-foreground">{{ 'COMMON.PAGE_OF' | translate: { page: m.page, pages: m.pages } }}</span>
          <button type="button" class="btn-ghost" [disabled]="m.page >= m.pages" (click)="go.emit(m.page + 1)">{{ 'COMMON.NEXT' | translate }}</button>
        </nav>
      }
    }
  `,
})
export class Pager {
  readonly meta = input<PageMeta | null | undefined>(null);
  readonly go = output<number>();
}
