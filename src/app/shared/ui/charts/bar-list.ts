import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { CHART, barLength, percent } from './scale';

export interface BarRow {
  key: string;
  /** A translation key, or text shown as it is. */
  label: string;
  value: number;
}

/**
 * One series as horizontal bars, in the order given (natural for statuses, ranked for
 * breakdowns). Thin bars from a shared baseline, the value at each tip in text ink, a tooltip
 * with the share on hover or focus, and a table view of the same numbers.
 */
@Component({
  selector: 'app-bar-list',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex items-center justify-between gap-3">
      <h3 class="text-sm font-semibold">{{ title() | translate }}</h3>
      @if (rows().length) {
        <button type="button" class="text-xs font-medium text-muted-foreground hover:text-foreground" [attr.aria-pressed]="asTable()" (click)="asTable.set(!asTable())">
          {{ (asTable() ? 'CHART.SHOW_CHART' : 'CHART.SHOW_TABLE') | translate }}
        </button>
      }
    </div>
    @if (!rows().length) {
      <p class="mt-3 text-sm text-muted-foreground">{{ empty() | translate }}</p>
    } @else if (asTable()) {
      <table class="table mt-2 text-sm">
        <thead>
          <tr>
            <th>{{ column() | translate }}</th>
            <th class="text-end">{{ 'CHART.COUNT' | translate }}</th>
            <th class="text-end">{{ 'CHART.SHARE' | translate }}</th>
          </tr>
        </thead>
        <tbody>
          @for (r of rows(); track r.key) {
            <tr>
              <td>{{ r.label | translate }}</td>
              <td class="text-end tabular-nums">{{ r.value }}</td>
              <td class="whitespace-nowrap text-end tabular-nums">{{ share(r.value) }} %</td>
            </tr>
          }
        </tbody>
      </table>
    } @else {
      <ul class="mt-3 space-y-1" role="list">
        @for (r of rows(); track r.key) {
          <li
            class="relative grid grid-cols-[minmax(6rem,11rem)_1fr] items-center gap-3 rounded py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            tabindex="0"
            [attr.aria-label]="(r.label | translate) + ': ' + r.value"
            (mouseenter)="hover.set(r.key)"
            (mouseleave)="hover.set(null)"
            (focus)="hover.set(r.key)"
            (blur)="hover.set(null)"
          >
            <span class="truncate text-xs" [style.color]="ink.inkMuted" [title]="r.label | translate">{{ r.label | translate }}</span>
            <span class="flex items-center gap-2 border-s" [style.border-color]="ink.baseline">
              <span
                class="block h-4"
                [style.width.%]="length(r.value)"
                [style.background]="ink.series"
                [style.border-radius]="'0 4px 4px 0'"
                [style.opacity]="hover() && hover() !== r.key ? 0.55 : 1"
              ></span>
              <span class="text-xs font-semibold tabular-nums" [style.color]="ink.ink">{{ r.value }}</span>
            </span>
            @if (hover() === r.key) {
              <span class="pointer-events-none absolute -top-8 start-[11rem] z-10 whitespace-nowrap rounded-md border border-border bg-card px-2 py-1 text-xs shadow-sm" role="tooltip">
                <span class="font-semibold">{{ r.label | translate }}</span> · {{ r.value }} · {{ share(r.value) }} %
              </span>
            }
          </li>
        }
      </ul>
    }
  `,
})
export class BarList {
  readonly title = input.required<string>();
  readonly rows = input.required<BarRow[]>();
  /** The first column's heading in the table view. */
  readonly column = input('CHART.LABEL');
  readonly empty = input('CHART.EMPTY');

  protected readonly ink = CHART;
  protected readonly asTable = signal(false);
  protected readonly hover = signal<string | null>(null);
  private readonly max = computed(() => Math.max(0, ...this.rows().map((r) => r.value)));
  private readonly total = computed(() => this.rows().reduce((sum, r) => sum + r.value, 0));

  protected length(value: number): number {
    // Leave room at the tip for the value.
    return barLength(value, this.max()) * 0.85;
  }

  protected share(value: number): number {
    return percent(value, this.total());
  }
}
