import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** A small coloured label; the caller gives the text and the colour classes. */
@Component({
  selector: 'app-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap" [class]="tone()"><ng-content /></span>`,
})
export class StatusBadge {
  readonly tone = input('bg-muted text-muted-foreground');
}
