import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { CHART, niceTicks, segments } from './scale';

export interface LinePoint {
  key: string;
  label: string;
  /** `null` is a missing value: a gap in the line. */
  value: number | null;
}

const HEIGHT = 260;
const PAD = { top: 16, right: 24, bottom: 28, left: 64 };

/**
 * One series over time: a 2px line with an area wash, a marker per known point, gaps where a
 * value is missing, an optional dashed reference line, a crosshair with a tooltip on hover, and
 * a table view. Drawn at the container's width so the text stays sharp.
 */
@Component({
  selector: 'app-line-chart',
  // Not `inline`: its measured width would be 0.
  host: { class: 'block' },
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex items-center justify-end">
      @if (points().length && ownTable()) {
        <button type="button" class="text-xs font-medium text-muted-foreground hover:text-foreground" [attr.aria-pressed]="asTable()" (click)="asTable.set(!asTable())">
          {{ (asTable() ? 'CHART.SHOW_CHART' : 'CHART.SHOW_TABLE') | translate }}
        </button>
      }
    </div>
    @if (asTable()) {
      <table class="table mt-2 text-sm">
        <thead>
          <tr>
            <th>{{ column() | translate }}</th>
            <th class="text-end">{{ valueLabel() | translate }}</th>
          </tr>
        </thead>
        <tbody>
          @for (p of points(); track p.key) {
            <tr>
              <td>{{ p.label }}</td>
              <td class="text-end tabular-nums">{{ p.value === null ? '–' : format()(p.value) }}</td>
            </tr>
          }
        </tbody>
      </table>
    } @else {
      <div class="relative mt-2" (mouseleave)="active.set(null)">
        <svg [attr.width]="width()" [attr.height]="height" class="block max-w-full" role="img" [attr.aria-label]="summary()" (mousemove)="track($event)">
          <!-- grid and y labels -->
          @for (t of flat() ? [0] : ticks(); track t) {
            <line [attr.x1]="pad.left" [attr.x2]="width() - pad.right" [attr.y1]="y(t)" [attr.y2]="y(t)" [attr.stroke]="t === 0 ? ink.baseline : ink.grid" stroke-width="1" />
            <text [attr.x]="pad.left - 8" [attr.y]="y(t)" text-anchor="end" dominant-baseline="middle" font-size="11" [attr.fill]="ink.inkMuted">{{ (axis() ?? format())(t) }}</text>
          }
          <!-- x labels, thinned to fit -->
          @for (p of points(); track p.key; let i = $index) {
            @if (i % labelEvery() === 0) {
              <text [attr.x]="x(i)" [attr.y]="height - 8" text-anchor="middle" font-size="11" [attr.fill]="ink.inkMuted">{{ p.label }}</text>
            }
          }
          <!-- reference -->
          @if (reference() !== null) {
            <line [attr.x1]="pad.left" [attr.x2]="width() - pad.right" [attr.y1]="y(reference()!)" [attr.y2]="y(reference()!)" [attr.stroke]="ink.inkMuted" stroke-width="1" stroke-dasharray="4 4" />
            <text [attr.x]="width() - pad.right" [attr.y]="y(reference()!) - 6" text-anchor="end" font-size="11" [attr.fill]="ink.inkMuted">{{ referenceLabel() | translate }}</text>
          }
          <!-- series -->
          @for (run of runs(); track $index) {
            <path [attr.d]="area(run)" [attr.fill]="ink.series" fill-opacity="0.1" />
            <path [attr.d]="line(run)" fill="none" [attr.stroke]="ink.series" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
          }
          <!-- crosshair -->
          @if (active() !== null) {
            <line [attr.x1]="x(active()!)" [attr.x2]="x(active()!)" [attr.y1]="pad.top" [attr.y2]="height - pad.bottom" [attr.stroke]="ink.baseline" stroke-width="1" />
          }
          @for (p of points(); track p.key; let i = $index) {
            @if (p.value !== null) {
              <circle [attr.cx]="x(i)" [attr.cy]="y(p.value)" [attr.r]="active() === i ? 5 : 4" [attr.fill]="ink.series" [attr.stroke]="ink.surface" stroke-width="2" />
            }
          }
        </svg>
        @if (active() !== null) {
          <div
            class="pointer-events-none absolute top-2 z-10 -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-card px-2 py-1 text-xs shadow-sm"
            [style.left.px]="x(active()!)"
            role="tooltip"
          >
            <span class="font-semibold">{{ points()[active()!].label }}</span> ·
            {{ points()[active()!].value === null ? ('CHART.NO_VALUE' | translate) : format()(points()[active()!].value!) }}
          </div>
        }
      </div>
    }
  `,
})
export class LineChart implements OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly points = input.required<LinePoint[]>();
  readonly format = input<(value: number) => string>((v) => String(v));
  /** A shorter text for the axis, when `format` is long. */
  readonly axis = input<((value: number) => string) | null>(null);
  /** Off when the page shows its own table of the same numbers. */
  readonly ownTable = input(true);
  readonly reference = input<number | null>(null);
  readonly referenceLabel = input('CHART.REFERENCE');
  readonly column = input('CHART.LABEL');
  readonly valueLabel = input('CHART.VALUE');
  readonly summary = input('');

  protected readonly ink = CHART;
  protected readonly pad = PAD;
  protected readonly height = HEIGHT;
  protected readonly asTable = signal(false);
  protected readonly active = signal<number | null>(null);
  protected readonly width = signal(640);
  private observer: ResizeObserver | null = null;

  protected readonly ticks = computed(() => {
    const values = this.points().map((p) => p.value ?? 0);
    return niceTicks(Math.max(0, ...values, this.reference() ?? 0), Math.min(0, ...values));
  });
  /** Nothing but zeros: only the zero line is worth a label. */
  protected readonly flat = computed(() => !this.reference() && this.points().every((p) => !p.value));
  protected readonly runs = computed(() => {
    const indexed = this.points().map((p, i) => ({ i, v: p.value }));
    return segments(indexed, (p) => p.v !== null) as { i: number; v: number }[][];
  });
  protected readonly labelEvery = computed(() => {
    const room = (this.width() - PAD.left - PAD.right) / 56;
    return Math.max(1, Math.ceil(this.points().length / Math.max(1, room)));
  });

  constructor() {
    afterNextRender(() => {
      const element = this.host.nativeElement as HTMLElement;
      this.observer = new ResizeObserver(([entry]) => this.width.set(Math.max(280, Math.floor(entry.contentRect.width))));
      this.observer.observe(element);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  protected x(i: number): number {
    const n = this.points().length;
    const span = this.width() - PAD.left - PAD.right;
    return n <= 1 ? PAD.left + span / 2 : PAD.left + (span * i) / (n - 1);
  }

  protected y(value: number): number {
    const ticks = this.ticks();
    const bottom = ticks[0];
    const top = ticks[ticks.length - 1];
    return PAD.top + (HEIGHT - PAD.top - PAD.bottom) * (1 - (value - bottom) / (top - bottom || 1));
  }

  protected line(run: { i: number; v: number }[]): string {
    return run.map((p, k) => `${k ? 'L' : 'M'}${this.x(p.i)},${this.y(p.v)}`).join(' ');
  }

  protected area(run: { i: number; v: number }[]): string {
    if (run.length < 2) return '';
    const base = this.y(0);
    return `${this.line(run)} L${this.x(run[run.length - 1].i)},${base} L${this.x(run[0].i)},${base} Z`;
  }

  /** The nearest point to the pointer: the hit area is the whole plot, not the marker. */
  protected track(event: MouseEvent): void {
    const n = this.points().length;
    if (!n) return;
    const rect = (event.currentTarget as SVGElement).getBoundingClientRect();
    const px = event.clientX - rect.left;
    const span = this.width() - PAD.left - PAD.right;
    const i = n <= 1 ? 0 : Math.round(((px - PAD.left) / span) * (n - 1));
    this.active.set(Math.min(n - 1, Math.max(0, i)));
  }
}
